import { NextResponse } from "next/server";
import { agAuthErrorResponse, authenticateAgRequest } from "@/lib/ag-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateAgRequest(request, ["blog:read", "blog:publish"]);
  if (!auth.ok) return agAuthErrorResponse(auth.status, auth.error);

  return NextResponse.json(
    {
      status: "ok",
      canRead: true,
      canPublish: true,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
