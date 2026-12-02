import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext turns the Next.js app (pages + API routes) into a single Cloudflare
 * Worker. D1 is bound as `DB` in wrangler.jsonc; R2 stays private and is reached
 * through short-lived presigned URLs signed with secrets set via wrangler.
 *
 * All authenticated pages are dynamic, so no incremental cache is configured.
 */
export default defineCloudflareConfig({});
