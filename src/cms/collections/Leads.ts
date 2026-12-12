import type { CollectionConfig, FieldAccess } from "payload";
import { ENQUIRY_TYPES } from "../../features/leads/schema";
import { hasRole } from "../access";
import { invalidateDashboardCache } from "../dashboard/cache";

/** Analysts see pipeline metrics, not people: personal fields are hidden from them. */
const notAnalystOnly: FieldAccess = ({ req }) => hasRole(req.user, "super-admin", "sales");

/** The first five are the original enum values and are kept as-is; the rest extend the workflow. */
export const LEAD_STATUSES = [
  "New",
  "Pending",
  "Contacted",
  "Qualified",
  "Disqualified",
  "Demo Scheduled",
  "Demo Confirmed",
  "Demo Completed",
  "Rescheduled",
  "Cancelled",
  "No Show",
  "Follow-up Required",
  "Trial Requested",
  "Converted",
  "Lost",
] as const;
export const LEAD_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;

export const Leads: CollectionConfig = {
  slug: "leads",
  labels: { singular: "Demo request", plural: "Demo requests" },
  admin: {
    useAsTitle: "reference",
    defaultColumns: ["reference", "name", "email", "organization", "productSlug", "enquiryType", "status", "assignedTo", "priority", "createdAt"],
    listSearchableFields: ["reference", "name", "email", "organization", "phone", "productSlug", "categorySlug", "source", "campaign"],
    group: "Sales",
  },
  hooks: {
    afterDelete: [() => invalidateDashboardCache()],
    afterChange: [
      () => invalidateDashboardCache(),
      async ({ doc, previousDoc, operation, req }) => {
        const log = (type: string, fromValue?: string | null, toValue?: string | null) =>
          req.payload.create({
            collection: "lead-activities",
            data: { lead: doc.id, type, actor: req.user?.id, fromValue: fromValue ?? undefined, toValue: toValue ?? undefined },
            overrideAccess: true,
            req,
          });
        const id = (v: unknown) => (v && typeof v === "object" ? String((v as { id: unknown }).id) : v == null ? null : String(v));
        if (operation === "create") {
          await log("created");
          return doc;
        }
        if (doc.status !== previousDoc.status) await log("status_changed", previousDoc.status, doc.status);
        if (id(doc.assignedTo) !== id(previousDoc.assignedTo)) await log("assigned", id(previousDoc.assignedTo), id(doc.assignedTo));
        if (doc.priority !== previousDoc.priority) await log("priority_changed", previousDoc.priority, doc.priority);
        if (Boolean(doc.archivedAt) !== Boolean(previousDoc.archivedAt)) await log(doc.archivedAt ? "archived" : "restored");
        return doc;
      },
    ],
  },
  access: {
    // Public submissions go through the validated /api/leads route using the local API, never through REST.
    create: () => false,
    read: ({ req }) => hasRole(req.user, "super-admin", "sales", "analyst"),
    update: ({ req }) => hasRole(req.user, "super-admin", "sales"),
    delete: ({ req }) => hasRole(req.user, "super-admin"),
  },
  fields: [
    { name: "reference", type: "text", required: true, unique: true, index: true, admin: { readOnly: true } },
    { name: "status", type: "select", required: true, defaultValue: "New", index: true, options: [...LEAD_STATUSES] },
    { name: "assignedTo", type: "relationship", relationTo: "users", index: true, admin: { position: "sidebar" } },
    { name: "priority", type: "select", required: true, defaultValue: "Medium", index: true, options: [...LEAD_PRIORITIES], admin: { position: "sidebar" } },
    { name: "nextFollowUpAt", type: "date", index: true, admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } } },
    { name: "lastContactedAt", type: "date", admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } } },
    { name: "finalOutcome", type: "textarea", access: { read: notAnalystOnly, update: notAnalystOnly, create: notAnalystOnly } },
    { name: "archivedAt", type: "date", index: true, admin: { position: "sidebar", readOnly: true, description: "Set when the request is archived. Archived requests stay in the database." } },
    { name: "enquiryType", type: "select", required: true, index: true, options: [...ENQUIRY_TYPES], admin: { readOnly: true } },
    { name: "name", type: "text", required: true, access: { read: notAnalystOnly }, admin: { readOnly: true } },
    { name: "email", type: "email", required: true, access: { read: notAnalystOnly }, admin: { readOnly: true } },
    { name: "phone", type: "text", access: { read: notAnalystOnly }, admin: { readOnly: true } },
    { name: "countryCode", type: "text", admin: { readOnly: true } },
    { name: "organization", type: "text", access: { read: notAnalystOnly }, admin: { readOnly: true } },
    { name: "message", type: "textarea", required: true, access: { read: notAnalystOnly }, admin: { readOnly: true } },
    { name: "productSlug", type: "text", index: true, admin: { readOnly: true } },
    { name: "categorySlug", type: "text", index: true, admin: { readOnly: true } },
    { name: "preferredContactTime", type: "text", access: { read: notAnalystOnly }, admin: { readOnly: true } },
    { name: "source", type: "text", admin: { readOnly: true } },
    { name: "campaign", type: "text", admin: { readOnly: true } },
    {
      name: "consent",
      type: "group",
      admin: { readOnly: true },
      fields: [
        { name: "privacyAcknowledgedAt", type: "date", required: true },
        { name: "marketingOptIn", type: "checkbox", defaultValue: false },
      ],
    },
    { name: "fingerprint", type: "text", required: true, index: true, access: { read: () => false }, admin: { hidden: true } },
    { name: "internalNotes", type: "textarea", access: { read: notAnalystOnly, update: notAnalystOnly, create: notAnalystOnly } },
  ],
};
