import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Trailing slashes are handled in proxy.ts exactly like the old .htaccess
  // ("/de/" keeps its slash, "/about/" redirects to "/about").
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  outputFileTracingRoot: __dirname,
  experimental: {
    globalNotFound: true,
  },
  outputFileTracingIncludes: {
    "/*": ["./content/site/**/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*\\.(webp|jpg|jpeg|svg)",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
      },
      {
        source: "/:path*\\.(css|js)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800" }],
      },
    ];
  },
};

export default nextConfig;
