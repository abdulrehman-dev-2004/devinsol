import { importSPKI, jwtVerify, type JWTPayload } from "jose";
import { NextResponse } from "next/server";

const AG_JWT_ISSUER = "autogeneratic";
const AG_JWT_AUDIENCE = "https://devinsol.vercel.app";
const AG_JWT_SUBJECT = "blog-automation";

export type AgScope = "blog:read" | "blog:publish";

// Public key only. The matching private key was used once to sign the
// AutoGeneratic token and was never stored in this repository.
const AG_JWT_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuDvsSY+c+2PmgJEfGOfE
cL6X88ICCKPREmzLt6glGWqWm4DL7JJrhlovWAgbjY1m1iiGKC4Z/YKfuZgHG3bV
sZ6PNA9YUdfSEotLZMeZGpNUZFVGKOEagg0vtQhdaasIFBZQ+vH7603nYLAjlPvv
MeWKGWcambGZgrO4FYN5Cqn2kQKaFHqrihbkHXypUSWulgvCLXuCdClqLANmWjFf
fnLstN1KCm4N2KGsZzJaT9iF8yNl+5ISkHT6WIWWupty4GYxvctExWYZowrHXs8m
TNE0N/2xl/yqDgdND2D3SB76kRAfA/n3vqDvgC0PfbUymRc3XBOdjaCYuAuXXErf
XwIDAQAB
-----END PUBLIC KEY-----`;

const publicKeyPromise = importSPKI(AG_JWT_PUBLIC_KEY_PEM, "RS256");

export type AgAuthResult =
  | { ok: true; payload: JWTPayload }
  | { ok: false; status: 401 | 403; error: string };

function extractScopes(scopeClaim: unknown): string[] {
  if (Array.isArray(scopeClaim)) {
    return scopeClaim.filter((value): value is string => typeof value === "string");
  }
  if (typeof scopeClaim === "string") {
    return scopeClaim.split(/\s+/).filter(Boolean);
  }
  return [];
}

export async function authenticateAgRequest(
  request: Request,
  requiredScopes: readonly AgScope[]
): Promise<AgAuthResult> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return { ok: false, status: 401, error: "Missing Authorization header" };
  }

  const match = /^Bearer\s+(\S+)$/.exec(authHeader.trim());
  if (!match) {
    return { ok: false, status: 401, error: "Malformed Authorization header" };
  }

  let payload: JWTPayload;
  try {
    const publicKey = await publicKeyPromise;
    const verified = await jwtVerify(match[1], publicKey, {
      algorithms: ["RS256"],
      issuer: AG_JWT_ISSUER,
      audience: AG_JWT_AUDIENCE,
    });
    payload = verified.payload;
  } catch {
    return { ok: false, status: 401, error: "Invalid or expired token" };
  }

  if (payload.sub !== AG_JWT_SUBJECT || typeof payload.exp !== "number") {
    return { ok: false, status: 401, error: "Invalid or expired token" };
  }

  const scopes = extractScopes(payload.scope);
  if (!requiredScopes.every((scope) => scopes.includes(scope))) {
    return { ok: false, status: 403, error: "Insufficient scope" };
  }

  return { ok: true, payload };
}

export function agAuthErrorResponse(status: 401 | 403, error: string): NextResponse {
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
