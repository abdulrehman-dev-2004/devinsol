import { NextResponse } from "next/server";
import { agAuthErrorResponse, authenticateAgRequest } from "@/lib/ag-auth";
import {
  createOrGetAgPost,
  InvalidCursorError,
  listAgPosts,
  validateCreatePostPayload,
} from "@/lib/blog";
import { buildPostUrl, getBaseUrl } from "@/lib/url";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const auth = await authenticateAgRequest(request, ["blog:read"]);
  if (!auth.ok) return agAuthErrorResponse(auth.status, auth.error);

  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const parsedLimit = rawLimit !== null ? Number.parseInt(rawLimit, 10) : 20;
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 20;
    const cursor = searchParams.get("cursor") || null;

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
        headers: NO_STORE_HEADERS,
      }
    );
  } catch (err) {
    if (err instanceof InvalidCursorError) {
      return NextResponse.json(
        { error: err.message },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    console.error("GET /ag/blog error:", err instanceof Error ? err.message : "Unknown error");
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: Request) {
  const auth = await authenticateAgRequest(request, ["blog:publish"]);
  if (!auth.ok) return agAuthErrorResponse(auth.status, auth.error);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body", code: "validation_error" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const validation = validateCreatePostPayload(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error, code: "validation_error" },
      { status: 422, headers: NO_STORE_HEADERS }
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
        headers: NO_STORE_HEADERS,
      }
    );
  } catch (err) {
    console.error("POST /ag/blog error:", err instanceof Error ? err.message : "Unknown error");
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
