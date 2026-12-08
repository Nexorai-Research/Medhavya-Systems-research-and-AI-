import type { CollectionConfig } from "payload";
import { hasRole } from "../access";

export const ACTIVITY_TYPES = [
  "created",
  "assigned",
  "status_changed",
  "priority_changed",
  "note_added",
  "demo_scheduled",
  "demo_rescheduled",
  "demo_cancelled",
  "demo_completed",
  "follow_up_created",
  "follow_up_completed",
  "archived",
  "restored",
] as const;

/** Append-only timeline + audit log for leads. Written by server hooks only, never edited or deleted through the API. */
export const LeadActivities: CollectionConfig = {
  slug: "lead-activities",
  labels: { singular: "Lead activity", plural: "Lead activities" },
  admin: { useAsTitle: "type", defaultColumns: ["lead", "type", "fromValue", "toValue", "actor", "createdAt"], group: "Sales" },
  access: {
    create: () => false,
    read: ({ req }) => hasRole(req.user, "super-admin", "sales", "analyst"),
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: "lead", type: "relationship", relationTo: "leads", required: true, index: true },
    { name: "type", type: "select", required: true, index: true, options: [...ACTIVITY_TYPES] },
    { name: "actor", type: "relationship", relationTo: "users" },
    { name: "fromValue", type: "text" },
    { name: "toValue", type: "text" },
    { name: "note", type: "textarea" },
  ],
};
