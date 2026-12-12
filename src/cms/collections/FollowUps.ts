import type { CollectionConfig } from "payload";
import { hasRole } from "../access";
import { invalidateDashboardCache } from "../dashboard/cache";
import { refreshLeadNextFollowUp } from "../lead-sync";

export const FOLLOW_UP_TYPES = ["Call", "Email", "WhatsApp", "Meeting", "Send Proposal", "Other"] as const;
export const FOLLOW_UP_STATUSES = ["Pending", "Completed", "Cancelled"] as const;

const staff = ({ req }: { req: { user?: unknown } }) => hasRole(req.user as object, "super-admin", "sales");

/** Many follow-ups per lead. Completing one never edits or removes the earlier ones, so the history stays intact. */
export const FollowUps: CollectionConfig = {
  slug: "follow-ups",
  labels: { singular: "Follow-up", plural: "Follow-ups" },
  admin: { useAsTitle: "type", defaultColumns: ["lead", "type", "dueAt", "assignedTo", "status", "nextAction"], group: "Sales" },
  access: {
    create: staff,
    read: ({ req }) => hasRole(req.user, "super-admin", "sales", "analyst"),
    update: staff,
    delete: ({ req }) => hasRole(req.user, "super-admin"),
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        if (data.status === "Completed" && originalDoc?.status !== "Completed") data.completedAt = new Date().toISOString();
        if (data.status && data.status !== "Completed") data.completedAt = null;
        return data;
      },
    ],
    afterDelete: [() => invalidateDashboardCache()],
    afterChange: [
      () => invalidateDashboardCache(),
      async ({ doc, previousDoc, operation, req }) => {
        const leadId = typeof doc.lead === "object" ? doc.lead.id : doc.lead;
        const log = (type: string, toValue?: string | null) =>
          req.payload.create({
            collection: "lead-activities",
            data: { lead: leadId, type, actor: req.user?.id, toValue: toValue ?? undefined, note: doc.nextAction ?? undefined },
            overrideAccess: true,
            req,
          });
        if (operation === "create") await log("follow_up_created", doc.dueAt);
        else if (doc.status === "Completed" && previousDoc.status !== "Completed") await log("follow_up_completed");
        await refreshLeadNextFollowUp(req, leadId);
        return doc;
      },
    ],
  },
  fields: [
    { name: "lead", type: "relationship", relationTo: "leads", required: true, index: true },
    { name: "type", type: "select", required: true, defaultValue: "Call", options: [...FOLLOW_UP_TYPES] },
    { name: "assignedTo", type: "relationship", relationTo: "users", index: true },
    { name: "dueAt", type: "date", required: true, index: true, admin: { date: { pickerAppearance: "dayAndTime" } } },
    { name: "status", type: "select", required: true, defaultValue: "Pending", index: true, options: [...FOLLOW_UP_STATUSES] },
    { name: "notes", type: "textarea" },
    { name: "nextAction", type: "text" },
    { name: "completedAt", type: "date", admin: { readOnly: true } },
    { name: "reminderSentAt", type: "date", admin: { readOnly: true, description: "Set when the reminder notification has gone out." } },
  ],
};
