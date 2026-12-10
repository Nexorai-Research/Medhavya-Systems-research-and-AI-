import type { CollectionConfig } from "payload";
import { hasRole } from "../access";
import { invalidateDashboardCache } from "../dashboard/cache";
import { setLeadStatusIfEarly } from "../lead-sync";

export const DEMO_STATUSES = ["Scheduled", "Confirmed", "Rescheduled", "Cancelled", "Completed", "No Show"] as const;
export const DEMO_ATTENDANCE = ["Pending", "Attended", "Did Not Attend"] as const;

const staff = ({ req }: { req: { user?: unknown } }) => hasRole(req.user as object, "super-admin", "sales");

/** One row per scheduled demo. A lead can have several (reschedules and repeat demos keep their history). */
export const DemoSchedules: CollectionConfig = {
  slug: "demo-schedules",
  labels: { singular: "Demo", plural: "Demos" },
  admin: { useAsTitle: "scheduledAt", defaultColumns: ["lead", "scheduledAt", "durationMinutes", "host", "status", "attendance"], group: "Sales" },
  access: {
    create: staff,
    read: ({ req }) => hasRole(req.user, "super-admin", "sales", "analyst"),
    update: staff,
    delete: ({ req }) => hasRole(req.user, "super-admin"),
  },
  hooks: {
    afterDelete: [() => invalidateDashboardCache()],
    afterChange: [
      () => invalidateDashboardCache(),
      async ({ doc, previousDoc, operation, req }) => {
        const leadId = typeof doc.lead === "object" ? doc.lead.id : doc.lead;
        const log = (type: string, fromValue?: string | null, toValue?: string | null) =>
          req.payload.create({
            collection: "lead-activities",
            data: { lead: leadId, type, actor: req.user?.id, fromValue: fromValue ?? undefined, toValue: toValue ?? undefined },
            overrideAccess: true,
            req,
          });
        if (operation === "create") {
          await log("demo_scheduled", undefined, doc.scheduledAt);
          await setLeadStatusIfEarly(req, leadId, "Demo Scheduled");
          return doc;
        }
        if (doc.scheduledAt !== previousDoc.scheduledAt) {
          await log("demo_rescheduled", previousDoc.scheduledAt, doc.scheduledAt);
          if (doc.status === "Scheduled" || doc.status === "Confirmed") await setLeadStatusIfEarly(req, leadId, "Rescheduled");
        }
        if (doc.status !== previousDoc.status) {
          if (doc.status === "Cancelled") await log("demo_cancelled");
          if (doc.status === "Completed") {
            await log("demo_completed");
            await setLeadStatusIfEarly(req, leadId, "Demo Completed");
          }
        }
        return doc;
      },
    ],
  },
  fields: [
    { name: "lead", type: "relationship", relationTo: "leads", required: true, index: true },
    { name: "scheduledAt", type: "date", required: true, index: true, admin: { date: { pickerAppearance: "dayAndTime" } } },
    { name: "durationMinutes", type: "number", required: true, defaultValue: 30, min: 5, max: 480 },
    { name: "timezone", type: "text", required: true, defaultValue: "Asia/Kolkata", admin: { description: "IANA timezone the demo was agreed in. The time itself is stored in UTC." } },
    { name: "meetingLink", type: "text", validate: (v: unknown) => !v || /^https?:\/\//i.test(String(v)) || "Meeting link must start with http:// or https://" },
    { name: "host", type: "relationship", relationTo: "users", index: true },
    { name: "status", type: "select", required: true, defaultValue: "Scheduled", index: true, options: [...DEMO_STATUSES] },
    { name: "attendance", type: "select", required: true, defaultValue: "Pending", options: [...DEMO_ATTENDANCE] },
    { name: "reminderSentAt", type: "date", admin: { readOnly: true, description: "Set when the reminder notification has gone out." } },
    { name: "notes", type: "textarea" },
  ],
};
