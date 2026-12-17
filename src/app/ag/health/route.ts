import { NextResponse } from "next/server";
import { verifyAgToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauthorized = verifyAgToken(request);
  if (unauthorized) return unauthorized;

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
