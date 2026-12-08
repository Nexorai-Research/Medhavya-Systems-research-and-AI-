/**
 * Local-only demo data so the sales dashboard has something to show.
 * Everything is tagged (leads.source = "demo-seed", staff emails @demo-seed.invalid) and removed by clear-demo-data.mts.
 * Usage: npx tsx scripts/seed-demo-data.mts
 */
import { randomBytes } from "node:crypto";
import { getCms } from "./_payload.mts";

const p = await getCms();
const o = { overrideAccess: true } as const;

if ((await p.count({ collection: "leads", where: { source: { equals: "demo-seed" } }, ...o })).totalDocs > 0) {
  console.log("Demo data already present. Run clear-demo-data.mts first to re-seed.");
  process.exit(0);
}

// Two demo staff so "employee-wise" has more than one bar. Random throw-away passwords: nobody can log in as them.
const staff = [];
for (const [name, email] of [["Demo Sales Aarav", "aarav@demo-seed.invalid"], ["Demo Sales Meera", "meera@demo-seed.invalid"]]) {
  staff.push(await p.create({ collection: "users", data: { name, email, password: randomBytes(24).toString("hex"), roles: ["sales"] }, ...o }));
}
const admin = (await p.find({ collection: "users", where: { email: { not_like: "demo-seed.invalid" } }, limit: 1, ...o })).docs[0];
const team = [...staff, admin, undefined]; // undefined = unassigned

const products = ["medhavya-crm", "medhavya-erp", "medhavya-hrms", "medhavya-finsight", "mediai", "medhavya-logitrack", "medhavya-agro"];
const categories = ["business-software", "ai-solutions", "industry-solutions"];
const enquiries = ["ProductDemo", "ProductDemo", "ProductDemo", "EnterpriseConsultation", "Sales", "General", "Partnership"] as const;
const campaigns = ["diwali-2026", "winter-launch", "ai-webinar", null];
const statuses = ["New", "New", "Pending", "Contacted", "Qualified", "Demo Scheduled", "Demo Confirmed", "Demo Completed", "Converted", "Lost", "Cancelled", "No Show", "Follow-up Required"] as const;
const priorities = ["Low", "Medium", "Medium", "High", "Urgent"] as const;
const orgs = ["Tata Agro Ltd", "Bharat Logistics", "Sunrise Schools", "Kaveri Textiles", "Nova Finserv", "Himalaya Foods", "Pune Auto Parts", "Orbit Health", "Zenith Retail", "Ganga Infra"];
const first = ["Rahul", "Priya", "Amit", "Sneha", "Vikram", "Anjali", "Rohan", "Neha", "Karan", "Pooja", "Arjun", "Divya"];
const last = ["Sharma", "Patil", "Iyer", "Khan", "Reddy", "Joshi", "Singh", "Nair", "Gupta", "Mehta"];
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const day = 86_400_000;

let n = 0;
for (let i = 0; i < 70; i++) {
  const created = new Date(Date.now() - Math.floor(Math.random() * 90 * day) - (i < 6 ? 0 : 0));
  if (i < 5) created.setTime(Date.now() - Math.floor(Math.random() * 6) * 3_600_000); // a few "today"
  const name = `${pick(first)} ${pick(last)}`;
  const status = pick(statuses);
  const assignee = status === "New" ? pick([undefined, undefined, admin]) : pick(team);
  const repeat = i % 9 === 0; // some returning requesters (same email, separate request)
  const email = repeat ? "repeat.customer@example.com" : `${name.toLowerCase().replace(" ", ".")}.${i}@example.com`;
  const lead = await p.create({
    collection: "leads",
    data: {
      reference: `MS-DEMO${String(i).padStart(4, "0")}`,
      status, priority: pick(priorities), enquiryType: pick(enquiries),
      assignedTo: assignee?.id, name, email,
      phone: `98${Math.floor(10000000 + Math.random() * 89999999)}`, countryCode: "+91",
      organization: pick(orgs), message: "Demo seed: we would like to see the product in action for our team.",
      productSlug: pick(products), categorySlug: pick(categories),
      preferredContactTime: pick(["Morning", "Afternoon", "Evening"]),
      source: "demo-seed", campaign: pick(campaigns) ?? undefined,
      consent: { privacyAcknowledgedAt: created.toISOString(), marketingOptIn: Math.random() > 0.5 },
      fingerprint: `demo-seed-${i}`, createdAt: created.toISOString(),
    },
    ...o,
  });
  n++;

  if (["Demo Scheduled", "Demo Confirmed", "Demo Completed", "Cancelled", "No Show"].includes(status)) {
    const future = status === "Demo Scheduled" || status === "Demo Confirmed";
    const when = new Date(Date.now() + (future ? 1 + Math.floor(Math.random() * 14) : -(1 + Math.floor(Math.random() * 30))) * day);
    await p.create({
      collection: "demo-schedules",
      data: {
        lead: lead.id, scheduledAt: when.toISOString(), durationMinutes: pick([30, 45, 60]), host: pick(team.filter(Boolean))?.id,
        meetingLink: "https://meet.example.com/demo-seed",
        status: status === "Demo Completed" ? "Completed" : status === "Cancelled" ? "Cancelled" : status === "No Show" ? "No Show" : status === "Demo Confirmed" ? "Confirmed" : "Scheduled",
        attendance: status === "Demo Completed" ? "Attended" : status === "No Show" ? "Did Not Attend" : "Pending",
      },
      ...o,
    });
  }
  if (["Contacted", "Qualified", "Follow-up Required", "Demo Completed"].includes(status)) {
    const offset = Math.floor(Math.random() * 10) - 5; // some overdue, some upcoming
    await p.create({
      collection: "follow-ups",
      data: { lead: lead.id, assignedTo: assignee?.id, type: pick(["Call", "Email", "WhatsApp", "Meeting"]), dueAt: new Date(Date.now() + offset * day).toISOString(), nextAction: "Share pricing and next steps" },
      ...o,
    });
  }
}
console.log(`Seeded ${n} demo leads (plus demos, follow-ups, 2 demo staff).`);
process.exit(0);
