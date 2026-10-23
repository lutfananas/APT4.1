import type { NextConfig } from "next";

// STATIC_EXPORT=1 -> build statis untuk Cloudflare Pages (API oleh functions/, bukan server Next).
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  output: isStatic ? "export" : "standalone",
  images: { unoptimized: isStatic },
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
