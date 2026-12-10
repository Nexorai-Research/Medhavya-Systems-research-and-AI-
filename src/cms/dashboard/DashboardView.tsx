import type { AdminViewServerProps } from "payload";
import { Gutter } from "@payloadcms/ui";
import { ENQUIRY_TYPES } from "../../features/leads/schema";
import { LEAD_STATUSES } from "../collections/Leads";
import { hasRole } from "../access";
import { type Bucket, getDashboardData, parseFilters } from "./metrics";

const card = { background: "var(--theme-elevation-50)", border: "1px solid var(--theme-elevation-150)", borderRadius: 8, padding: 16 } as const;
const COLORS = ["#2563eb", "#16a34a", "#d97706", "#9333ea", "#dc2626", "#0891b2", "#65a30d", "#db2777", "#475569", "#ca8a04", "#0d9488", "#7c3aed"];

const KPIS: { key: string; label: string; href?: string; warn?: boolean }[] = [
  { key: "total", label: "Total demo requests", href: "/admin/collections/leads" },
  { key: "today", label: "Today's requests" },
  { key: "week", label: "This week's requests" },
  { key: "month", label: "This month's requests" },
  { key: "new", label: "New requests", href: "/admin/collections/leads?where[status][equals]=New" },
  { key: "pending", label: "Pending requests", href: "/admin/collections/leads?where[status][equals]=Pending" },
  { key: "unassigned", label: "Unassigned", href: "/admin/collections/leads?where[assignedTo][exists]=false", warn: true },
  { key: "assigned", label: "Assigned" },
  { key: "upcoming", label: "Upcoming demos", href: "/admin/collections/demo-schedules" },
  { key: "completed", label: "Completed demos" },
  { key: "cancelled", label: "Cancelled demos" },
  { key: "high", label: "High priority", href: "/admin/collections/leads?where[priority][in]=High,Urgent", warn: true },
  { key: "overdue", label: "Overdue follow-ups", href: "/admin/collections/follow-ups?where[status][equals]=Pending", warn: true },
];

function Bars({ title, data }: { title: string; data: Bucket[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <section style={card}>
      <h4 style={{ margin: "0 0 12px" }}>{title}</h4>
      {data.length === 0 || data.every((d) => d.value === 0) ? (
        <p style={{ opacity: 0.6, margin: 0 }}>No data for these filters.</p>
      ) : (
        data.map((d, i) => (
          <div key={d.label} style={{ display: "grid", gridTemplateColumns: "minmax(80px,38%) 1fr 36px", gap: 8, alignItems: "center", marginBottom: 6, fontSize: 13 }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={d.label}>{d.label}</span>
            <span style={{ background: "var(--theme-elevation-100)", borderRadius: 4, height: 14 }}>
              <span style={{ display: "block", height: "100%", width: `${(d.value / max) * 100}%`, background: COLORS[i % COLORS.length], borderRadius: 4 }} />
            </span>
            <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{d.value}</span>
          </div>
        ))
      )}
    </section>
  );
}

function Columns({ title, data }: { title: string; data: Bucket[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 640, h = 180, pad = 22, bw = (w - pad * 2) / Math.max(1, data.length);
  const step = Math.ceil(data.length / 10);
  return (
    <section style={card}>
      <h4 style={{ margin: "0 0 12px" }}>{title}</h4>
      <svg viewBox={`0 0 ${w} ${h + 22}`} role="img" aria-label={title} style={{ width: "100%", height: "auto" }}>
        {data.map((d, i) => {
          const bh = (d.value / max) * (h - pad);
          return (
            <g key={`${d.label}${i}`}>
              <rect x={pad + i * bw + 1} y={h - bh} width={Math.max(1, bw - 2)} height={bh} rx={2} fill="#2563eb"><title>{`${d.label}: ${d.value}`}</title></rect>
              {i % step === 0 && <text x={pad + i * bw + bw / 2} y={h + 14} fontSize={9} textAnchor="middle" fill="currentColor" opacity={0.7}>{d.label}</text>}
            </g>
          );
        })}
        <text x={0} y={10} fontSize={10} fill="currentColor" opacity={0.7}>{max}</text>
      </svg>
    </section>
  );
}

export async function DashboardView({ payload, searchParams, user }: AdminViewServerProps) {
  if (!hasRole(user, "super-admin", "sales", "analyst")) {
    return (
      <Gutter>
        <h1>Welcome</h1>
        <p>The sales dashboard is available to Sales, Analyst and Super Admin roles. Use the menu to manage content.</p>
      </Gutter>
    );
  }
  const f = parseFilters(searchParams ?? {});
  const data = await getDashboardData(payload, f);
  const input = { padding: "6px 8px", border: "1px solid var(--theme-elevation-200)", borderRadius: 4, background: "var(--theme-input-bg)", color: "inherit" } as const;
  const opt = (v: string | undefined, val: string, label = val) => <option key={val} value={val}>{label}</option>;
  const select = (name: string, label: string, current: string | undefined, options: { value: string; label: string }[]) => (
    <label style={{ display: "grid", gap: 2, fontSize: 12 }}>
      {label}
      <select name={name} defaultValue={current ?? ""} style={input}>
        <option value="">All</option>
        {options.map((o) => opt(current, o.value, o.label))}
      </select>
    </label>
  );
  const same = (s: string[]) => s.map((v) => ({ value: v, label: v }));

  return (
    <Gutter>
      <h1 style={{ marginBottom: 4 }}>Sales dashboard</h1>
      <p style={{ opacity: 0.7, marginTop: 0 }}>Numbers come from the database and are cached for up to 30 seconds (last read {new Date(data.generatedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST); your own edits show immediately. Dates use India time (IST). Archived requests are excluded unless ticked.</p>

      <form method="get" style={{ ...card, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "end", marginBottom: 20 }}>
        <label style={{ display: "grid", gap: 2, fontSize: 12 }}>From<input type="date" name="from" defaultValue={f.from} style={input} /></label>
        <label style={{ display: "grid", gap: 2, fontSize: 12 }}>To<input type="date" name="to" defaultValue={f.to} style={input} /></label>
        {select("product", "Product", f.product, same(data.options.products))}
        {select("category", "Category", f.category, same(data.options.categories))}
        {select("status", "Status", f.status, same([...LEAD_STATUSES]))}
        {select("assignee", "Assigned employee", f.assignee, [{ value: "none", label: "Unassigned" }, ...data.options.employees.map((e) => ({ value: String(e.id), label: e.label }))])}
        {select("enquiry", "Enquiry type", f.enquiry, same([...ENQUIRY_TYPES]))}
        {select("source", "Source", f.source, same(data.options.sources))}
        <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 12 }}><input type="checkbox" name="archived" value="1" defaultChecked={f.includeArchived} />Include archived</label>
        <button type="submit" style={{ ...input, background: "var(--theme-elevation-800)", color: "var(--theme-elevation-0)", cursor: "pointer" }}>Apply</button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- /admin is a Payload route, not a Next page */}
        <a href="/admin" style={{ ...input, textDecoration: "none", color: "inherit" }}>Clear all filters</a>
      </form>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))", gap: 12, marginBottom: 20 }}>
        {KPIS.map((k) => {
          const value = data.kpis[k.key] ?? 0;
          const body = (
            <div style={{ ...card, borderLeft: `4px solid ${k.warn && value > 0 ? "#dc2626" : "#2563eb"}` }}>
              <div style={{ fontSize: 12, opacity: 0.75 }}>{k.label}</div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
            </div>
          );
          return k.href ? <a key={k.key} href={k.href} style={{ textDecoration: "none", color: "inherit" }}>{body}</a> : <div key={k.key}>{body}</div>;
        })}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: 16, marginBottom: 40 }}>
        <Columns title="Demo requests over time" data={data.overTime} />
        <Columns title="Monthly request trend (last 12 months)" data={data.monthly} />
        <Bars title="Product-wise requests" data={data.byProduct} />
        <Bars title="Status distribution" data={data.byStatus} />
        <Bars title="Enquiry type distribution" data={data.byEnquiry} />
        <Bars title="Category-wise requests" data={data.byCategory} />
        <Bars title="Source-wise requests" data={data.bySource} />
        <Bars title="Campaign-wise requests" data={data.byCampaign} />
        <Bars title="Employee-wise distribution" data={data.byEmployee} />
      </div>
    </Gutter>
  );
}
