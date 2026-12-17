import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostBySlug } from "@/lib/blog";
import { sanitizeBlogHtml } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { preview } = await searchParams;
  const post = await getPostBySlug(slug, preview === "1");

  if (!post) {
    return { title: "Post Not Found | Devinsol" };
  }

  return {
    title: post.seo_title || post.title,
    description: post.seo_description || post.excerpt || undefined,
    keywords: Array.isArray(post.seo_keywords) && post.seo_keywords.length > 0 ? post.seo_keywords : undefined,
  };
}

export default async function BlogDetailPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const isPreview = preview === "1";

  const post = await getPostBySlug(slug, isPreview);
  if (!post) {
    notFound();
  }

  const safeHtml = sanitizeBlogHtml(post.content_html);

  return (
    <article>
      <p style={{ marginBottom: "1.25rem", fontSize: "0.9rem", color: "var(--muted)" }}>
        <Link href="/blog">&larr; Back to Blog</Link>
      </p>

      {post.status === "draft" && (
        <div className="draft-banner">
          Draft Preview — This article is not publicly listed yet.
        </div>
      )}

      <header className="article-header">
        <h1>{post.title}</h1>
        <div className="post-meta">
          {post.author && <span>By {post.author}</span>}
          <span>
            {new Date(post.published_at ?? post.created_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </span>
          {Array.isArray(post.categories) && post.categories.length > 0 && (
            <span>{post.categories.join(" / ")}</span>
          )}
        </div>
      </header>

      {post.featured_image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.featured_image_url}
          alt={post.featured_image_alt || post.title}
          className="featured-image"
        />
      )}

      <div
        className="article-content"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />

      {Array.isArray(post.tags) && post.tags.length > 0 && (
        <div className="tag-list">
          {post.tags.map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
