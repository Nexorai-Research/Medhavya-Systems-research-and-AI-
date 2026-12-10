import { sql } from "@payloadcms/db-postgres";
import type { Payload } from "payload";
import { ENQUIRY_TYPES } from "../../features/leads/schema";
import { LEAD_STATUSES } from "../collections/Leads";
import { cached } from "./cache";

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
  /** Epoch ms when these numbers were read from the database (they may be served from a 30 s cache). */
  generatedAt: number;
};

/**
 * Dashboard numbers in five database round trips that all run at the same time (it used to be sixteen queries in
 * three sequential stages). On Cloudflare every query opens its own connection, so fewer and parallel queries is
 * what keeps this page fast when the database is far away. Results are identical to the former per-widget queries.
 */
export async function getDashboardData(payload: Payload, f: Filters): Promise<DashboardData> {
  return cached(JSON.stringify(f), () => loadDashboardData(payload, f));
}

async function loadDashboardData(payload: Payload, f: Filters): Promise<DashboardData> {
  const db = payload.db.drizzle as unknown as { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> };
  const q = async (query: unknown) => (await db.execute(query)).rows;
  const W = where(f);
  const num = (v: unknown) => Number(v ?? 0);

  const nowLocal = sql`(now() at time zone ${TZ})`;
  const kpiQuery = q(sql`select k.*, d.*, fu.* from
    (select
      count(*) as total,
      count(*) filter (where (l.created_at at time zone ${TZ})::date = ${nowLocal}::date) as today,
      count(*) filter (where date_trunc('week', l.created_at at time zone ${TZ}) = date_trunc('week', ${nowLocal})) as week,
      count(*) filter (where date_trunc('month', l.created_at at time zone ${TZ}) = date_trunc('month', ${nowLocal})) as month,
      count(*) filter (where l.status = 'New') as new,
      count(*) filter (where l.status = 'Pending') as pending,
      count(*) filter (where l.assigned_to_id is null) as unassigned,
      count(*) filter (where l.assigned_to_id is not null) as assigned,
      count(*) filter (where l.priority in ('High','Urgent')) as high
     from leads l where ${W}) k,
    (select
      count(*) filter (where d.status in ('Scheduled','Confirmed','Rescheduled') and d.scheduled_at >= now()) as upcoming,
      count(*) filter (where d.status = 'Completed') as completed,
      count(*) filter (where d.status = 'Cancelled') as cancelled
     from demo_schedules d join leads l on l.id = d.lead_id where ${W}) d,
    (select count(*) as overdue
     from follow_ups x join leads l on l.id = x.lead_id
     where x.status = 'Pending' and x.due_at < now() and ${W}) fu`);

  const overTimeQuery = q(sql`select to_char(day, 'DD Mon') as label, coalesce(c.n, 0) as value
    from generate_series(
      coalesce(${f.from ?? null}::date, (${nowLocal}::date - 29)),
      coalesce(${f.to ?? null}::date, ${nowLocal}::date), interval '1 day') as day
    left join (select (l.created_at at time zone ${TZ})::date as d, count(*) as n from leads l where ${W} group by 1) c on c.d = day::date
    order by day limit 366`);

  const monthlyQuery = q(sql`select to_char(m, 'Mon YY') as label, coalesce(c.n, 0) as value
    from generate_series(date_trunc('month', ${nowLocal}) - interval '11 months', date_trunc('month', ${nowLocal}), interval '1 month') as m
    left join (select date_trunc('month', l.created_at at time zone ${TZ}) as mo, count(*) as n
      from leads l where ${where({ ...f, from: undefined, to: undefined })} group by 1) c on c.mo = m
    order by m`);

  // Seven "top 12 by count" breakdowns in one statement, tagged by widget and ranked within it.
  const group = (tag: string, expr: string, joinUsers = false) =>
    sql`(select g, label, value, ord from (
        select ${tag}::text as g, coalesce(${sql.raw(expr)}::text, 'Unknown') as label, count(*) as value,
               row_number() over (order by count(*) desc) as ord
        from leads l ${joinUsers ? sql`left join users u on u.id = l.assigned_to_id` : sql``}
        where ${W} group by 2) s where ord <= 12)`;
  const groupsQuery = q(sql`${sql.join(
    [
      group("product", "l.product_slug"),
      group("status", "l.status"),
      group("enquiry", "l.enquiry_type"),
      group("category", "l.category_slug"),
      group("source", "l.source"),
      group("campaign", "l.campaign"),
      group("employee", "coalesce(u.name, u.email, 'Unassigned')", true),
    ],
    sql` union all `,
  )} order by g, ord`);

  // Filter drop-down options and the employee list, also in one statement.
  const distinct = (tag: string, col: string) =>
    sql`(select ${tag}::text as k, v::text as label, null::int as id, row_number() over (order by v) as ord
      from (select distinct ${sql.raw(col)} as v from leads where ${sql.raw(col)} is not null order by 1 limit 200) s)`;
  const optionsQuery = q(sql`${sql.join(
    [
      distinct("product", "product_slug"),
      distinct("category", "category_slug"),
      distinct("source", "source"),
      sql`(select 'employee'::text as k, coalesce(name, email)::text as label, id, row_number() over (order by coalesce(name, email)) as ord from users)`,
    ],
    sql` union all `,
  )} order by k, ord`);

  const [[kpiRow], overTime, monthly, groupRows, optionRows] = await Promise.all([kpiQuery, overTimeQuery, monthlyQuery, groupsQuery, optionsQuery]);

  const buckets = (rows: Record<string, unknown>[]): Bucket[] => rows.map((r) => ({ label: String(r.label ?? "—"), value: num(r.value) }));
  const groupOf = (tag: string) => buckets(groupRows.filter((r) => r.g === tag));
  const optionOf = (tag: string) => optionRows.filter((r) => r.k === tag);
  const n = (key: string) => num(kpiRow?.[key]);

  return {
    kpis: {
      total: n("total"), today: n("today"), week: n("week"), month: n("month"),
      new: n("new"), pending: n("pending"), unassigned: n("unassigned"), assigned: n("assigned"),
      upcoming: n("upcoming"), completed: n("completed"), cancelled: n("cancelled"),
      high: n("high"), overdue: n("overdue"),
    },
    overTime: buckets(overTime),
    monthly: buckets(monthly),
    byProduct: groupOf("product"),
    byStatus: groupOf("status"),
    byEnquiry: groupOf("enquiry"),
    byCategory: groupOf("category"),
    bySource: groupOf("source"),
    byCampaign: groupOf("campaign"),
    byEmployee: groupOf("employee"),
    options: {
      products: optionOf("product").map((r) => String(r.label)),
      categories: optionOf("category").map((r) => String(r.label)),
      sources: optionOf("source").map((r) => String(r.label)),
      employees: optionOf("employee").map((e) => ({ id: num(e.id), label: String(e.label) })),
    },
    generatedAt: Date.now(),
  };
}
