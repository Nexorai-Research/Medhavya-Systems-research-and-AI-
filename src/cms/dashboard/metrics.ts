import { sql } from "@payloadcms/db-postgres";
import type { Payload } from "payload";
import { ENQUIRY_TYPES } from "../../features/leads/schema";
import { LEAD_STATUSES } from "../collections/Leads";

/** All calendar logic (today / this week / month) is evaluated in the business timezone, not the server's. */
const TZ = "Asia/Kolkata";

export type Filters = {
  from?: string;
  to?: string;
  product?: string;
  category?: string;
  status?: string;
  assignee?: string;
  enquiry?: string;
  source?: string;
  includeArchived?: boolean;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-zA-Z0-9_.:-]{1,100}$/;

/** Reads raw `searchParams`, drops anything invalid. Enum-typed values are matched against the real option lists. */
export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s.trim() ? s.trim() : undefined;
  };
  const f: Filters = {};
  const from = one("from");
  const to = one("to");
  if (from && DATE.test(from)) f.from = from;
  if (to && DATE.test(to)) f.to = to;
  const product = one("product");
  if (product && SLUG.test(product)) f.product = product;
  const category = one("category");
  if (category && SLUG.test(category)) f.category = category;
  const status = one("status");
  if (status && (LEAD_STATUSES as readonly string[]).includes(status)) f.status = status;
  const assignee = one("assignee");
  if (assignee && (assignee === "none" || /^\d{1,9}$/.test(assignee))) f.assignee = assignee;
  const enquiry = one("enquiry");
  if (enquiry && (ENQUIRY_TYPES as readonly string[]).includes(enquiry)) f.enquiry = enquiry;
  const source = one("source");
  if (source && SLUG.test(source)) f.source = source;
  if (one("archived") === "1") f.includeArchived = true;
  return f;
}

function where(f: Filters, alias = "l") {
  const c = (col: string) => sql.raw(`${alias}.${col}`);
  const parts = [sql`true`];
  if (!f.includeArchived) parts.push(sql`${c("archived_at")} is null`);
  if (f.from) parts.push(sql`${c("created_at")} >= (${f.from}::date)::timestamp at time zone ${TZ}`);
  if (f.to) parts.push(sql`${c("created_at")} < ((${f.to}::date + 1)::timestamp at time zone ${TZ})`);
  if (f.product) parts.push(sql`${c("product_slug")} = ${f.product}`);
  if (f.category) parts.push(sql`${c("category_slug")} = ${f.category}`);
  if (f.status) parts.push(sql`${c("status")} = ${f.status}`);
  if (f.assignee === "none") parts.push(sql`${c("assigned_to_id")} is null`);
  else if (f.assignee) parts.push(sql`${c("assigned_to_id")} = ${Number(f.assignee)}`);
  if (f.enquiry) parts.push(sql`${c("enquiry_type")} = ${f.enquiry}`);
  if (f.source) parts.push(sql`${c("source")} = ${f.source}`);
  return sql.join(parts, sql` and `);
}

export type Bucket = { label: string; value: number };

export type DashboardData = {
  kpis: Record<string, number>;
  overTime: Bucket[];
  monthly: Bucket[];
  byProduct: Bucket[];
  byStatus: Bucket[];
  byEnquiry: Bucket[];
  byCategory: Bucket[];
  bySource: Bucket[];
  byCampaign: Bucket[];
  byEmployee: Bucket[];
  options: { products: string[]; categories: string[]; sources: string[]; employees: { id: number; label: string }[] };
};

export async function getDashboardData(payload: Payload, f: Filters): Promise<DashboardData> {
  const db = payload.db.drizzle as unknown as { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> };
  const q = async (query: unknown) => (await db.execute(query)).rows;
  const W = where(f);
  const num = (v: unknown) => Number(v ?? 0);
  const buckets = (rows: Record<string, unknown>[]): Bucket[] => rows.map((r) => ({ label: String(r.label ?? "—"), value: num(r.value) }));
  const group = (expr: string, joinUsers = false) =>
    q(sql`select coalesce(${sql.raw(expr)}::text, 'Unknown') as label, count(*) as value
      from leads l ${joinUsers ? sql`left join users u on u.id = l.assigned_to_id` : sql``}
      where ${W} group by 1 order by 2 desc limit 12`);

  const nowLocal = sql`(now() at time zone ${TZ})`;
  const [k] = await q(sql`select
      count(*) as total,
      count(*) filter (where (l.created_at at time zone ${TZ})::date = ${nowLocal}::date) as today,
      count(*) filter (where date_trunc('week', l.created_at at time zone ${TZ}) = date_trunc('week', ${nowLocal})) as week,
      count(*) filter (where date_trunc('month', l.created_at at time zone ${TZ}) = date_trunc('month', ${nowLocal})) as month,
      count(*) filter (where l.status = 'New') as new,
      count(*) filter (where l.status = 'Pending') as pending,
      count(*) filter (where l.assigned_to_id is null) as unassigned,
      count(*) filter (where l.assigned_to_id is not null) as assigned,
      count(*) filter (where l.priority in ('High','Urgent')) as high
    from leads l where ${W}`);

  const [d] = await q(sql`select
      count(*) filter (where d.status in ('Scheduled','Confirmed','Rescheduled') and d.scheduled_at >= now()) as upcoming,
      count(*) filter (where d.status = 'Completed') as completed,
      count(*) filter (where d.status = 'Cancelled') as cancelled
    from demo_schedules d join leads l on l.id = d.lead_id where ${W}`);

  const [fu] = await q(sql`select count(*) as overdue
    from follow_ups x join leads l on l.id = x.lead_id
    where x.status = 'Pending' and x.due_at < now() and ${W}`);

  const overTime = await q(sql`select to_char(day, 'DD Mon') as label, coalesce(c.n, 0) as value
    from generate_series(
      coalesce(${f.from ?? null}::date, (${nowLocal}::date - 29)),
      coalesce(${f.to ?? null}::date, ${nowLocal}::date), interval '1 day') as day
    left join (select (l.created_at at time zone ${TZ})::date as d, count(*) as n from leads l where ${W} group by 1) c on c.d = day::date
    order by day limit 366`);

  const monthly = await q(sql`select to_char(m, 'Mon YY') as label, coalesce(c.n, 0) as value
    from generate_series(date_trunc('month', ${nowLocal}) - interval '11 months', date_trunc('month', ${nowLocal}), interval '1 month') as m
    left join (select date_trunc('month', l.created_at at time zone ${TZ}) as mo, count(*) as n
      from leads l where ${where({ ...f, from: undefined, to: undefined })} group by 1) c on c.mo = m
    order by m`);

  const [byProduct, byStatus, byEnquiry, byCategory, bySource, byCampaign, byEmployee] = await Promise.all([
    group("l.product_slug"),
    group("l.status"),
    group("l.enquiry_type"),
    group("l.category_slug"),
    group("l.source"),
    group("l.campaign"),
    group("coalesce(u.name, u.email, 'Unassigned')", true),
  ]);

  const distinct = async (col: string) =>
    (await q(sql`select distinct ${sql.raw(col)} as v from leads where ${sql.raw(col)} is not null order by 1 limit 200`)).map((r) => String(r.v));
  const [products, categories, sources, employees] = await Promise.all([
    distinct("product_slug"),
    distinct("category_slug"),
    distinct("source"),
    q(sql`select id, coalesce(name, email) as label from users order by 2`),
  ]);

  const n = (r: Record<string, unknown> | undefined, key: string) => num(r?.[key]);
  return {
    kpis: {
      total: n(k, "total"), today: n(k, "today"), week: n(k, "week"), month: n(k, "month"),
      new: n(k, "new"), pending: n(k, "pending"), unassigned: n(k, "unassigned"), assigned: n(k, "assigned"),
      upcoming: n(d, "upcoming"), completed: n(d, "completed"), cancelled: n(d, "cancelled"),
      high: n(k, "high"), overdue: n(fu, "overdue"),
    },
    overTime: buckets(overTime),
    monthly: buckets(monthly),
    byProduct: buckets(byProduct),
    byStatus: buckets(byStatus),
    byEnquiry: buckets(byEnquiry),
    byCategory: buckets(byCategory),
    bySource: buckets(bySource),
    byCampaign: buckets(byCampaign),
    byEmployee: buckets(byEmployee),
    options: { products, categories, sources, employees: employees.map((e) => ({ id: num(e.id), label: String(e.label) })) },
  };
}
