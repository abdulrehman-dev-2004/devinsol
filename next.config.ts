import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure no trailing slash redirects break POST /ag/blog
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
