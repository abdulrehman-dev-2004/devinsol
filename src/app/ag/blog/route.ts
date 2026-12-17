import { NextResponse } from "next/server";
import { verifyAgToken } from "@/lib/auth";
import { createOrGetAgPost, listAgPosts, validateCreatePostPayload } from "@/lib/blog";
import { buildPostUrl, getBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = verifyAgToken(request);
  if (unauthorized) return unauthorized;

  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const parsedLimit = rawLimit ? Number.parseInt(rawLimit, 10) : 50;
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 50;
    const cursor = searchParams.get("cursor");

    const { items, nextCursor } = await listAgPosts(limit, cursor);
    const baseUrl = getBaseUrl(request);

    return NextResponse.json(
      {
        items: items.map((row) => ({
          id: String(row.id),
          externalId: row.external_id,
          title: row.title,
          slug: row.slug,
          url: buildPostUrl(baseUrl, row.slug, row.status),
          status: row.status,
          publishedAt: new Date(row.published_at ?? row.created_at).toISOString(),
        })),
        nextCursor,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("GET /ag/blog error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const unauthorized = verifyAgToken(request);
  if (unauthorized) return unauthorized;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body", code: "validation_error" },
      { status: 400 }
    );
  }

  const validation = validateCreatePostPayload(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error, code: "validation_error" },
      { status: 400 }
    );
  }

  try {
    const { row, created, warnings } = await createOrGetAgPost(validation.data);
    const baseUrl = getBaseUrl(request);

    return NextResponse.json(
      {
        id: String(row.id),
        externalId: row.external_id,
        url: buildPostUrl(baseUrl, row.slug, row.status),
        status: row.status,
        warnings,
      },
      {
        status: created ? 201 : 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("POST /ag/blog error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
