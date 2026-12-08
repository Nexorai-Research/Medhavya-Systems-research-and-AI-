import type { PayloadRequest } from "payload";

/** Statuses a demo event may advance automatically. Anything later in the pipeline (Converted, Lost, ...) is never overwritten. */
const EARLY = ["New", "Pending", "Contacted", "Qualified", "Demo Scheduled", "Demo Confirmed", "Rescheduled", "Follow-up Required"];

export async function setLeadStatusIfEarly(req: PayloadRequest, leadId: number | string, status: string) {
  const lead = await req.payload.findByID({ collection: "leads", id: leadId, depth: 0, overrideAccess: true, req });
  if (!EARLY.includes(lead.status) || lead.status === status) return;
  await req.payload.update({ collection: "leads", id: leadId, data: { status: status as never }, overrideAccess: true, req });
}

/** Keeps `leads.nextFollowUpAt` equal to the earliest pending follow-up (or null when none are pending). */
export async function refreshLeadNextFollowUp(req: PayloadRequest, leadId: number | string) {
  const { docs } = await req.payload.find({
    collection: "follow-ups",
    where: { and: [{ lead: { equals: leadId } }, { status: { equals: "Pending" } }] },
    sort: "dueAt",
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  await req.payload.update({ collection: "leads", id: leadId, data: { nextFollowUpAt: docs[0]?.dueAt ?? null }, overrideAccess: true, req });
}
