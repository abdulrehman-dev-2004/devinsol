import crypto from "crypto";
import { getSql } from "./db";
import { sanitizeBlogHtml } from "./sanitize";

export interface AgBlogPostRow {
  id: string;
  external_id: string;
  title: string;
  slug: string;
  content_html: string;
  excerpt: string | null;
  featured_image_url: string | null;
  featured_image_alt: string | null;
  categories: string[];
  subcategories: string[];
  tags: string[];
  author: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string[];
  status: "published" | "draft";
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePostInput {
  externalId: string;
  title: string;
  content: string;
  status: "publish" | "draft";
  slug?: string;
  excerpt?: string;
  featuredImage?: {
    url?: string;
    alt?: string;
  };
  categories?: string[];
  subcategories?: string[];
  tags?: string[];
  author?: string;
  seo?: {
    title?: string;
    description?: string;
    focusKeywords?: string[];
  };
}

export function slugify(text: string): string {
  const cleaned = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "post";
}

function isUniqueViolation(err: unknown): boolean {
  if (typeof err !== "object" || err === null || !("code" in err)) return false;
  return (err as { code?: unknown }).code === "23505";
}

export class InvalidCursorError extends Error {
  constructor() {
    super("Invalid cursor");
    this.name = "InvalidCursorError";
  }
}

function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function normalizeStringArray(val: unknown, fieldName: string): { ok: true; value: string[] } | { ok: false; error: string } {
  if (val === undefined || val === null) return { ok: true, value: [] };
  if (!Array.isArray(val) || !val.every((item) => typeof item === "string")) {
    return { ok: false, error: `${fieldName} must be an array of strings` };
  }
  return { ok: true, value: val.map((s) => s.trim()).filter(Boolean) };
}

export function validateCreatePostPayload(body: unknown): { ok: true; data: CreatePostInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }

  const obj = body as Record<string, unknown>;

  if (typeof obj.externalId !== "string" || !obj.externalId.trim()) {
    return { ok: false, error: "externalId is required and must be a non-empty string" };
  }
  if (typeof obj.title !== "string" || !obj.title.trim()) {
    return { ok: false, error: "title is required and must be a non-empty string" };
  }
  if (typeof obj.content !== "string" || !obj.content.trim()) {
    return { ok: false, error: "content is required and must be a non-empty string" };
  }
  if (obj.status !== "publish" && obj.status !== "draft") {
    return { ok: false, error: 'status is required and must be "publish" or "draft"' };
  }

  if (obj.slug !== undefined && typeof obj.slug !== "string") {
    return { ok: false, error: "slug must be a string" };
  }
  if (obj.excerpt !== undefined && obj.excerpt !== null && typeof obj.excerpt !== "string") {
    return { ok: false, error: "excerpt must be a string" };
  }
  if (obj.author !== undefined && obj.author !== null && typeof obj.author !== "string") {
    return { ok: false, error: "author must be a string" };
  }

  const categoriesRes = normalizeStringArray(obj.categories, "categories");
  if (!categoriesRes.ok) return categoriesRes;

  const subcategoriesRes = normalizeStringArray(obj.subcategories, "subcategories");
  if (!subcategoriesRes.ok) return subcategoriesRes;

  const tagsRes = normalizeStringArray(obj.tags, "tags");
  if (!tagsRes.ok) return tagsRes;

  let featuredImage: { url?: string; alt?: string } | undefined;
  if (obj.featuredImage !== undefined && obj.featuredImage !== null) {
    if (typeof obj.featuredImage !== "object" || Array.isArray(obj.featuredImage)) {
      return { ok: false, error: "featuredImage must be an object" };
    }
    const img = obj.featuredImage as Record<string, unknown>;
    if (img.url !== undefined && typeof img.url !== "string") {
      return { ok: false, error: "featuredImage.url must be a string" };
    }
    if (img.alt !== undefined && typeof img.alt !== "string") {
      return { ok: false, error: "featuredImage.alt must be a string" };
    }
    featuredImage = {
      url: typeof img.url === "string" ? img.url.trim() : undefined,
      alt: typeof img.alt === "string" ? img.alt.trim() : undefined,
    };
  }

  let seo: { title?: string; description?: string; focusKeywords?: string[] } | undefined;
  if (obj.seo !== undefined && obj.seo !== null) {
    if (typeof obj.seo !== "object" || Array.isArray(obj.seo)) {
      return { ok: false, error: "seo must be an object" };
    }
    const seoObj = obj.seo as Record<string, unknown>;
    if (seoObj.title !== undefined && typeof seoObj.title !== "string") {
      return { ok: false, error: "seo.title must be a string" };
    }
    if (seoObj.description !== undefined && typeof seoObj.description !== "string") {
      return { ok: false, error: "seo.description must be a string" };
    }
    const kwRes = normalizeStringArray(seoObj.focusKeywords, "seo.focusKeywords");
    if (!kwRes.ok) return kwRes;
    seo = {
      title: typeof seoObj.title === "string" ? seoObj.title.trim() : undefined,
      description: typeof seoObj.description === "string" ? seoObj.description.trim() : undefined,
      focusKeywords:
        seoObj.focusKeywords === undefined || seoObj.focusKeywords === null
          ? undefined
          : kwRes.value,
    };
  }

  return {
    ok: true,
    data: {
      externalId: obj.externalId.trim(),
      title: obj.title.trim(),
      content: obj.content,
      status: obj.status,
      slug: typeof obj.slug === "string" && obj.slug.trim() ? obj.slug.trim() : undefined,
      excerpt: typeof obj.excerpt === "string" ? obj.excerpt.trim() : undefined,
      featuredImage,
      categories: obj.categories === undefined || obj.categories === null ? undefined : categoriesRes.value,
      subcategories: obj.subcategories === undefined || obj.subcategories === null ? undefined : subcategoriesRes.value,
      tags: obj.tags === undefined || obj.tags === null ? undefined : tagsRes.value,
      author: typeof obj.author === "string" ? obj.author.trim() : undefined,
      seo,
    },
  };
}

type Sql = ReturnType<typeof getSql>;

async function updateExistingAgPost(
  sql: Sql,
  current: AgBlogPostRow,
  input: CreatePostInput,
  sanitizedHtml: string,
  dbStatus: "published" | "draft",
  warnings: string[]
): Promise<{ row: AgBlogPostRow; created: false; warnings: string[] }> {
  let nextSlug = current.slug;
  if (input.slug) {
    const requestedSlug = slugify(input.slug);
    if (requestedSlug !== current.slug) {
      const slugOwner = (await sql`
        SELECT id FROM ag_blog_posts WHERE slug = ${requestedSlug} AND id <> ${current.id} LIMIT 1
      `) as { id: string }[];
      if (slugOwner.length > 0) {
        warnings.push(
          `Slug "${requestedSlug}" is already in use; kept existing slug "${current.slug}".`
        );
      } else {
        nextSlug = requestedSlug;
      }
    }
  }

  let nextFeaturedImageUrl = current.featured_image_url;
  let nextFeaturedImageAlt = current.featured_image_alt;
  if (input.featuredImage !== undefined) {
    nextFeaturedImageAlt = input.featuredImage.alt ?? null;
    nextFeaturedImageUrl = null;
    if (input.featuredImage.url) {
      if (isSafeHttpUrl(input.featuredImage.url)) {
        nextFeaturedImageUrl = input.featuredImage.url;
      } else {
        warnings.push("featuredImage.url was ignored because it is not a valid http/https URL.");
      }
    }
  }

  const excerpt = input.excerpt !== undefined ? input.excerpt : current.excerpt;
  const categories = input.categories !== undefined ? input.categories : current.categories;
  const subcategories = input.subcategories !== undefined ? input.subcategories : current.subcategories;
  const tags = input.tags !== undefined ? input.tags : current.tags;
  const author = input.author !== undefined ? input.author : current.author;
  const seoTitle = input.seo?.title !== undefined ? input.seo.title : current.seo_title;
  const seoDescription =
    input.seo?.description !== undefined ? input.seo.description : current.seo_description;
  const seoKeywords =
    input.seo?.focusKeywords !== undefined ? input.seo.focusKeywords : current.seo_keywords;

  const publishedAt =
    dbStatus === "published" ? current.published_at ?? new Date().toISOString() : null;

  const runUpdate = async (slug: string) =>
    (await sql`
      UPDATE ag_blog_posts SET
        title = ${input.title},
        slug = ${slug},
        content_html = ${sanitizedHtml},
        excerpt = ${excerpt},
        featured_image_url = ${nextFeaturedImageUrl},
        featured_image_alt = ${nextFeaturedImageAlt},
        categories = ${JSON.stringify(categories ?? [])}::jsonb,
        subcategories = ${JSON.stringify(subcategories ?? [])}::jsonb,
        tags = ${JSON.stringify(tags ?? [])}::jsonb,
        author = ${author},
        seo_title = ${seoTitle},
        seo_description = ${seoDescription},
        seo_keywords = ${JSON.stringify(seoKeywords ?? [])}::jsonb,
        status = ${dbStatus},
        published_at = ${publishedAt},
        updated_at = NOW()
      WHERE id = ${current.id}
      RETURNING *
    `) as AgBlogPostRow[];

  try {
    const updated = await runUpdate(nextSlug);
    return { row: updated[0], created: false, warnings };
  } catch (err) {
    if (!isUniqueViolation(err) || nextSlug === current.slug) throw err;
    warnings.push(`Slug "${nextSlug}" is already in use; kept existing slug "${current.slug}".`);
    const updated = await runUpdate(current.slug);
    return { row: updated[0], created: false, warnings };
  }
}

export async function createOrGetAgPost(
  input: CreatePostInput
): Promise<{ row: AgBlogPostRow; created: boolean; warnings: string[] }> {
  const sql = getSql();
  const warnings: string[] = [];

  const sanitizedHtml = sanitizeBlogHtml(input.content);
  const dbStatus: "published" | "draft" = input.status === "publish" ? "published" : "draft";

  const existing = (await sql`
    SELECT * FROM ag_blog_posts WHERE external_id = ${input.externalId} LIMIT 1
  `) as AgBlogPostRow[];

  if (existing.length > 0) {
    return updateExistingAgPost(sql, existing[0], input, sanitizedHtml, dbStatus, warnings);
  }

  let featuredImageUrl: string | null = null;
  if (input.featuredImage?.url) {
    if (isSafeHttpUrl(input.featuredImage.url)) {
      featuredImageUrl = input.featuredImage.url.trim();
    } else {
      warnings.push("featuredImage.url was ignored because it is not a valid http/https URL.");
    }
  }

  const baseSlug = slugify(input.slug || input.title);
  const slugSuffix = crypto.createHash("sha256").update(input.externalId).digest("hex").slice(0, 6);
  const slugCandidates = [
    baseSlug,
    `${baseSlug}-${slugSuffix}`,
    `${baseSlug}-${slugSuffix}-${crypto.randomUUID().slice(0, 8)}`,
  ];

  const id = crypto.randomUUID();
  const publishedAt = dbStatus === "published" ? new Date().toISOString() : null;

  for (let attempt = 0; attempt < slugCandidates.length; attempt += 1) {
    const slug = slugCandidates[attempt];
    try {
      const inserted = (await sql`
        INSERT INTO ag_blog_posts (
          id,
          external_id,
          title,
          slug,
          content_html,
          excerpt,
          featured_image_url,
          featured_image_alt,
          categories,
          subcategories,
          tags,
          author,
          seo_title,
          seo_description,
          seo_keywords,
          status,
          published_at
        ) VALUES (
          ${id},
          ${input.externalId},
          ${input.title},
          ${slug},
          ${sanitizedHtml},
          ${input.excerpt ?? null},
          ${featuredImageUrl},
          ${input.featuredImage?.alt ?? null},
          ${JSON.stringify(input.categories ?? [])}::jsonb,
          ${JSON.stringify(input.subcategories ?? [])}::jsonb,
          ${JSON.stringify(input.tags ?? [])}::jsonb,
          ${input.author ?? null},
          ${input.seo?.title ?? null},
          ${input.seo?.description ?? null},
          ${JSON.stringify(input.seo?.focusKeywords ?? [])}::jsonb,
          ${dbStatus},
          ${publishedAt}
        )
        ON CONFLICT (external_id) DO NOTHING
        RETURNING *
      `) as AgBlogPostRow[];

      if (inserted.length > 0) {
        if (slug !== baseSlug) {
          warnings.push(`Slug "${baseSlug}" already existed; assigned "${slug}".`);
        }
        return { row: inserted[0], created: true, warnings };
      }
      break;
    } catch (err) {
      if (!isUniqueViolation(err) || attempt === slugCandidates.length - 1) {
        throw err;
      }
    }
  }

  const raceExisting = (await sql`
    SELECT * FROM ag_blog_posts WHERE external_id = ${input.externalId} LIMIT 1
  `) as AgBlogPostRow[];

  if (raceExisting.length === 0) {
    throw new Error("Failed to create or locate blog post");
  }

  return { row: raceExisting[0], created: false, warnings };
}

interface CursorPayload {
  ts: string;
  id: string;
}

export function encodeCursor(ts: string, id: string): string {
  return Buffer.from(JSON.stringify({ ts, id }), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string): CursorPayload | null {
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as CursorPayload).ts === "string" &&
      !Number.isNaN(Date.parse((parsed as CursorPayload).ts)) &&
      typeof (parsed as CursorPayload).id === "string" &&
      (parsed as CursorPayload).id.length > 0
    ) {
      return parsed as CursorPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export async function listAgPosts(limit: number, cursor?: string | null): Promise<{
  items: AgBlogPostRow[];
  nextCursor: string | null;
}> {
  const sql = getSql();
  const clampedLimit = Math.min(Math.max(limit, 1), 100);
  const fetchLimit = clampedLimit + 1;

  const decoded = cursor ? decodeCursor(cursor) : null;
  if (cursor && !decoded) {
    throw new InvalidCursorError();
  }

  const rows = decoded
    ? ((await sql`
        SELECT * FROM ag_blog_posts
        WHERE (COALESCE(published_at, created_at), id) < (${decoded.ts}::timestamptz, ${decoded.id})
        ORDER BY COALESCE(published_at, created_at) DESC, id DESC
        LIMIT ${fetchLimit}
      `) as AgBlogPostRow[])
    : ((await sql`
        SELECT * FROM ag_blog_posts
        ORDER BY COALESCE(published_at, created_at) DESC, id DESC
        LIMIT ${fetchLimit}
      `) as AgBlogPostRow[]);

  const hasMore = rows.length > clampedLimit;
  const items = hasMore ? rows.slice(0, clampedLimit) : rows;

  let nextCursor: string | null = null;
  if (hasMore && items.length > 0) {
    const last = items[items.length - 1];
    const ts = new Date(last.published_at ?? last.created_at).toISOString();
    nextCursor = encodeCursor(ts, last.id);
  }

  return { items, nextCursor };
}

export async function listPublishedPosts(limit = 50): Promise<AgBlogPostRow[]> {
  const sql = getSql();
  return (await sql`
    SELECT * FROM ag_blog_posts
    WHERE status = 'published'
    ORDER BY COALESCE(published_at, created_at) DESC, id DESC
    LIMIT ${limit}
  `) as AgBlogPostRow[];
}

export async function getPostBySlug(slug: string, allowDraft = false): Promise<AgBlogPostRow | null> {
  const sql = getSql();
  const rows = allowDraft
    ? ((await sql`
        SELECT * FROM ag_blog_posts WHERE slug = ${slug} LIMIT 1
      `) as AgBlogPostRow[])
    : ((await sql`
        SELECT * FROM ag_blog_posts WHERE slug = ${slug} AND status = 'published' LIMIT 1
      `) as AgBlogPostRow[]);

  return rows[0] ?? null;
}
