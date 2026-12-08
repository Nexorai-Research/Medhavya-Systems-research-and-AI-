/** Removes everything seed-demo-data.mts created (and nothing else). Usage: npx tsx scripts/clear-demo-data.mts */
import { getCms } from "./_payload.mts";

const p = await getCms();
const o = { overrideAccess: true } as const;

const leads = await p.find({ collection: "leads", where: { source: { equals: "demo-seed" } }, limit: 1000, depth: 0, pagination: false, ...o });
const ids = leads.docs.map((l) => l.id);
if (ids.length) {
  for (const collection of ["lead-activities", "demo-schedules", "follow-ups"] as const) {
    await p.delete({ collection, where: { lead: { in: ids } }, ...o });
  }
  await p.delete({ collection: "leads", where: { id: { in: ids } }, ...o });
}
const users = await p.delete({ collection: "users", where: { email: { like: "@demo-seed.invalid" } }, ...o });
console.log(`Removed ${ids.length} demo leads and ${users.docs.length} demo staff users.`);
process.exit(0);
