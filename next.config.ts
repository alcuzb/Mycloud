import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Gives `next dev` the same D1 binding (`env.DB`) that production has on
// Cloudflare Workers, backed by a local SQLite file under .wrangler/state.
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Uploads are streamed to R2 from the browser; server actions only carry metadata.
    serverActions: { bodySizeLimit: "2mb" },
  },
  images: {
    // Media is served from private R2 through short-lived presigned URLs,
    // so we intentionally use plain <img loading="lazy"> and skip the optimizer.
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  poweredByHeader: false,
};

export default nextConfig;
