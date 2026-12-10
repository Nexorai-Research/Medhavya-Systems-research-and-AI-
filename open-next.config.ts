import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Pages are prerendered at build time and served from the static-assets cache: no R2 or KV bucket to provision.
export default defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache });
