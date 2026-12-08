import { enquiryLabels, type EnquiryType } from "./schema";
import type { LeadRecord } from "./store";

/** Pure email templates (no I/O) so they can be unit tested. Every visitor-supplied value is escaped. */

export const VISITOR_SUBJECT = "Thank You for Contacting Medhavya Systems – Enquiry Received";
export const ADMIN_SUBJECT_PREFIX = "New enquiry";

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Collapses control characters and line breaks so a visitor-supplied value can never inject headers or extra lines. */
export function singleLine(value: string) {
  let out = "";
  for (const ch of value) {
    const code = ch.codePointAt(0)!;
    out += code < 0x20 || code === 0x7f || code === 0x2028 || code === 0x2029 ? " " : ch;
  }
  return out.replace(/ {2,}/g, " ").trim();
}

export function enquiryTypeLabel(type: string) {
  return enquiryLabels[type as EnquiryType] ?? type;
}

/** Submission time in India Standard Time, which is what the sales team works in. */
export function formatCreatedAt(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(date)} IST`;
}

function detailRows(lead: LeadRecord) {
  return [
    ["Reference", lead.reference],
    ["Enquiry Type", enquiryTypeLabel(lead.enquiryType)],
    ["Status", lead.status],
    ["Assigned To", lead.assignedTo ?? "Unassigned"],
    ["Created At", formatCreatedAt(lead.createdAt)],
  ] as const;
}

const wrap = (inner: string) =>
  `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1b2430">` +
  `<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e1e6ef;border-radius:8px;padding:24px">${inner}</div></body></html>`;

/**
 * Internal alert. Intentionally carries no personal data (name, email, phone, message): the team opens the lead
 * in the CMS, so personal data is never copied into mailboxes.
 */
export function adminAlertEmail(lead: LeadRecord, adminUrl?: string): EmailContent {
  const rows = detailRows(lead);
  const table =
    `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:14px">` +
    `<tr><th align="left" style="padding:10px 12px;background:#0b1f4d;color:#ffffff;border:1px solid #0b1f4d">Field</th><th align="left" style="padding:10px 12px;background:#0b1f4d;color:#ffffff;border:1px solid #0b1f4d">Details</th></tr>` +
    rows.map(([k, v]) => `<tr><td style="padding:10px 12px;border:1px solid #e1e6ef;font-weight:bold;background:#f8f9fc">${escapeHtml(k)}</td><td style="padding:10px 12px;border:1px solid #e1e6ef">${escapeHtml(v)}</td></tr>`).join("") +
    `</table>`;
  const link = adminUrl ? `<p style="margin:16px 0 0;font-size:14px"><a href="${escapeHtml(adminUrl)}" style="color:#2f5bea">Open the Leads list in the CMS</a></p>` : "";
  return {
    subject: `${ADMIN_SUBJECT_PREFIX} ${lead.reference} – ${enquiryTypeLabel(lead.enquiryType)}`,
    html: wrap(`<h2 style="margin:0 0 16px;font-size:18px">New enquiry received</h2>${table}${link}`),
    text: [`New enquiry received`, ...rows.map(([k, v]) => `${k}: ${v}`), ...(adminUrl ? ["", `Leads: ${adminUrl}`] : [])].join("\n"),
  };
}

/** Confirmation to the visitor, following the wording agreed with the business. */
export function visitorConfirmationEmail(lead: LeadRecord): EmailContent {
  const name = singleLine(lead.name);
  const details = [
    ["Reference", lead.reference],
    ["Enquiry Type", enquiryTypeLabel(lead.enquiryType)],
    ["Status", "New"],
    ["Created At", formatCreatedAt(lead.createdAt)],
  ] as const;
  const p = (s: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${s}</p>`;
  const html = wrap(
    p(`Hi ${escapeHtml(name)},`) +
      p("Thank you for contacting Medhavya Systems.") +
      p("We have successfully received your enquiry.") +
      p("Your enquiry details are:") +
      `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;margin:0 0 16px">` +
      details.map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;font-weight:bold">${escapeHtml(k)}:</td><td style="padding:6px 0">${escapeHtml(v)}</td></tr>`).join("") +
      `</table>` +
      p("Our team will review your request and get in touch with you soon.") +
      p("Please keep your enquiry reference ID for future communication.") +
      p("Thank you for your interest in Medhavya Systems.") +
      p("Best Regards,<br>Medhavya Systems<br>Support Team"),
  );
  const text = [
    `Hi ${name},`,
    "",
    "Thank you for contacting Medhavya Systems.",
    "",
    "We have successfully received your enquiry.",
    "",
    "Your enquiry details are:",
    "",
    ...details.map(([k, v]) => `${k}: ${v}`),
    "",
    "Our team will review your request and get in touch with you soon.",
    "",
    "Please keep your enquiry reference ID for future communication.",
    "",
    "Thank you for your interest in Medhavya Systems.",
    "",
    "Best Regards,",
    "Medhavya Systems",
    "Support Team",
  ].join("\n");
  return { subject: VISITOR_SUBJECT, html, text };
}
