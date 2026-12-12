import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { buildConfig } from "payload";
import { EnterpriseServices, Industries, ProductCategories, Products, Resources } from "./cms/collections/content";
import { DemoSchedules } from "./cms/collections/DemoSchedules";
import { FollowUps } from "./cms/collections/FollowUps";
import { LeadActivities } from "./cms/collections/LeadActivities";
import { Leads } from "./cms/collections/Leads";
import { Users } from "./cms/collections/Users";

const dirname = path.dirname(fileURLToPath(import.meta.url));

function secret() {
  const value = process.env.PAYLOAD_SECRET;
  if (value) return value;
  // `next build` evaluates this module without serving requests; a real secret is required at runtime.
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("PAYLOAD_SECRET must be set in production");
  }
  return "development-only-secret-do-not-use-in-production";
}

/**
 * On Cloudflare the database is reached through Hyperdrive (connection pooling close to the database) when the
 * `HYPERDRIVE` binding exists in wrangler.jsonc; otherwise, and everywhere else, DATABASE_URL is used directly.
 * The binding is read from the request context without importing the adapter, so Node scripts and Docker are unaffected.
 */
function databaseUrl() {
  const ctx = (globalThis as Record<symbol, { env?: { HYPERDRIVE?: { connectionString?: string } } } | undefined>)[Symbol.for("__cloudflare-context__")];
  return ctx?.env?.HYPERDRIVE?.connectionString || process.env.DATABASE_URL;
}

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  secret: secret(),
  routes: { api: "/cms-api" }, // keeps /api/* free for the public site's own routes
  graphQL: { disable: true },
  admin: {
    user: Users.slug,
    avatar: "default", // no third-party (Gravatar) requests
    meta: { titleSuffix: " · Medhavya CMS" },
    importMap: { baseDir: dirname },
    components: { views: { dashboard: { Component: "/cms/dashboard/DashboardView#DashboardView" } } },
  },
  collections: [Users, ProductCategories, Products, Industries, EnterpriseServices, Resources, Leads, LeadActivities, DemoSchedules, FollowUps],
  editor: lexicalEditor(),
  db: postgresAdapter({
    // Cloudflare Workers cannot reuse a connection across requests, so each client is used once there.
    pool: {
      connectionString: databaseUrl(),
      ...(typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers" ? { maxUses: 1 } : {}),
    },
    migrationDir: path.resolve(dirname, "../migrations"),
    push: false, // schema changes ship as reviewed migrations: `npm run cms:migrate`
  }),
  typescript: { outputFile: path.resolve(dirname, "payload-types.ts") },
});
