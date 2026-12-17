export function getBaseUrl(request?: Request): string {
  if (request) {
    const forwardedHost = request.headers.get("x-forwarded-host");
    const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
    if (forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`.replace(/\/+$/, "");
    }

    const host = request.headers.get("host");
    if (host) {
      const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
      return `${proto}://${host}`.replace(/\/+$/, "");
    }

    try {
      const origin = new URL(request.url).origin;
      if (origin && origin !== "null") {
        return origin.replace(/\/+$/, "");
      }
    } catch {
      // Fallback below
    }
  }

  const envUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (envUrl) {
    const normalized = envUrl.startsWith("http") ? envUrl : `https://${envUrl}`;
    return normalized.replace(/\/+$/, "");
  }

  return "https://devinsol.vercel.app";
}

export function buildPostUrl(baseUrl: string, slug: string, status: string): string {
  const encodedSlug = encodeURIComponent(slug);
  if (status === "draft") {
    return `${baseUrl}/blog/${encodedSlug}?preview=1`;
  }
  return `${baseUrl}/blog/${encodedSlug}`;
}
