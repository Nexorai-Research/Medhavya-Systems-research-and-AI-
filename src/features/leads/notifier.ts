import "server-only";
import { createHmac } from "node:crypto";
import { env, siteUrl } from "@/lib/env";
import { log } from "@/lib/log";
import { createSharedRateLimiter } from "@/lib/shared-rate-limit";
import { adminAlertEmail, visitorConfirmationEmail, type EmailContent } from "./email";
import type { LeadRecord } from "./store";

/** Notification port (Module 03 §10). Email/CRM adapters plug in here with server-side credentials. */
export interface LeadNotifier {
  notify(lead: LeadRecord): Promise<void>;
}

/** Development adapter: logs only the opaque reference and enquiry type — never personal data. */
const consoleNotifier: LeadNotifier = {
  async notify(lead) {
    log.info("lead.notification.queued", { reference: lead.reference, enquiryType: lead.enquiryType });
  },
};

const noopNotifier: LeadNotifier = { async notify() {} };

const WEBHOOK_TIMEOUT_MS = 5000;

/** Exactly the fields sent to the owner-configured destination. Nothing else (no fingerprint, consent internals) is allowed. */
export function webhookPayload(lead: LeadRecord) {
  return {
    reference: lead.reference,
    enquiryType: lead.enquiryType,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    organization: lead.organization,
    message: lead.message,
    productSlug: lead.productSlug,
    categorySlug: lead.categorySlug,
    source: lead.source,
    campaign: lead.campaign,
    marketingOptIn: lead.consent.marketingOptIn,
    createdAt: lead.createdAt,
  };
}

/**
 * Generic webhook adapter. Personal data deliberately leaves the site to the destination the owner configured.
 * Logs and errors carry only the opaque reference and HTTP status. Single attempt, no retries in the request path.
 */
export function createWebhookNotifier(options: { url: string; secret?: string; timeoutMs?: number }): LeadNotifier {
  return {
    async notify(lead) {
      const body = JSON.stringify(webhookPayload(lead));
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (options.secret) {
        headers["X-Medhavya-Signature"] = `sha256=${createHmac("sha256", options.secret).update(body).digest("hex")}`;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? WEBHOOK_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetch(options.url, { method: "POST", headers, body, signal: controller.signal, redirect: "error" });
      } catch {
        throw new Error(controller.signal.aborted ? "Lead webhook timed out" : "Lead webhook request failed");
      } finally {
        clearTimeout(timer);
      }
      if (!response.ok) throw new Error(`Lead webhook responded with HTTP ${response.status}`);
      log.info("lead.webhook.delivered", { reference: lead.reference, status: response.status });
    },
  };
}

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const EMAIL_TIMEOUT_MS = 5000;
const EMAIL_SHAPE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

/** Splits a comma-separated list and drops anything that is not a plausible address. */
export function parseEmailList(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => EMAIL_SHAPE.test(s));
}

/**
 * Resend adapter (HTTPS, so it works on Cloudflare Workers). Sends two independent messages in parallel:
 * an internal alert to every admin address, and a confirmation to the visitor. One failing never blocks the other,
 * and neither can fail the visitor's submission. Errors and logs carry only the reference and HTTP status.
 */
export function createEmailNotifier(options: {
  apiKey: string;
  from: string;
  adminTo: string[];
  adminUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** Called before the visitor confirmation; return false to skip it (per-address throttle). The admin alert is unaffected. */
  allowVisitorEmail?: (email: string) => Promise<boolean>;
}): LeadNotifier {
  async function send(kind: "admin" | "visitor", lead: LeadRecord, to: string[], content: EmailContent) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? EMAIL_TIMEOUT_MS);
    let response: Response;
    try {
      response = await (options.fetchImpl ?? fetch)(RESEND_ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${options.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from: options.from, to, subject: content.subject, html: content.html, text: content.text }),
        signal: controller.signal,
        redirect: "error",
      });
    } catch {
      throw new Error(`${kind} email ${controller.signal.aborted ? "timed out" : "request failed"}`);
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) throw new Error(`${kind} email responded with HTTP ${response.status}`);
    log.info("lead.email.sent", { reference: lead.reference, kind, status: response.status });
  }

  return {
    async notify(lead) {
      const jobs: Promise<void>[] = [];
      if (options.adminTo.length > 0) jobs.push(send("admin", lead, options.adminTo, adminAlertEmail(lead, options.adminUrl)));
      else log.warn("lead.email.no_admin_recipients", { reference: lead.reference });
      jobs.push(
        (async () => {
          if (options.allowVisitorEmail && !(await options.allowVisitorEmail(lead.email))) {
            log.warn("lead.email.visitor_throttled", { reference: lead.reference });
            return;
          }
          await send("visitor", lead, [lead.email], visitorConfirmationEmail(lead));
        })(),
      );

      const results = await Promise.allSettled(jobs);
      const failures = results.filter((r): r is PromiseRejectedResult => r.status === "rejected").map((r) => String(r.reason?.message ?? r.reason));
      if (failures.length > 0) throw new Error(failures.join("; "));
    },
  };
}

let webhook: LeadNotifier | undefined;
let email: LeadNotifier | undefined;

/** At most N confirmation emails per visitor address per hour; keyed by a hash, so addresses are not stored. */
function visitorLimiter() {
  const config = env();
  const limiter = createSharedRateLimiter({ limit: config.LEAD_CONFIRMATION_EMAILS_PER_HOUR, windowMs: 60 * 60 * 1000, useDatabase: Boolean(config.DATABASE_URL) });
  return async (address: string) => (await limiter(`confirm:${address.toLowerCase()}`)).allowed;
}

export function leadNotifier(): LeadNotifier {
  const config = env();
  if (config.LEAD_NOTIFIER === "email") {
    if (!config.RESEND_API_KEY || !config.LEAD_EMAIL_FROM) {
      // Misconfiguration must never break enquiries: keep storing leads and say so loudly in the logs.
      log.warn("lead.email.not_configured", { missing: [!config.RESEND_API_KEY && "RESEND_API_KEY", !config.LEAD_EMAIL_FROM && "LEAD_EMAIL_FROM"].filter(Boolean).join(",") });
      return consoleNotifier;
    }
    email ??= createEmailNotifier({
      apiKey: config.RESEND_API_KEY,
      from: config.LEAD_EMAIL_FROM,
      adminTo: parseEmailList(config.LEAD_ADMIN_EMAILS),
      adminUrl: `${siteUrl()}/admin/collections/leads`,
      allowVisitorEmail: visitorLimiter(),
    });
    return email;
  }
  if (config.LEAD_NOTIFIER === "webhook") {
    // env() has already validated that LEAD_WEBHOOK_URL is present and safe.
    webhook ??= createWebhookNotifier({ url: config.LEAD_WEBHOOK_URL!, secret: config.LEAD_WEBHOOK_SECRET });
    return webhook;
  }
  return config.LEAD_NOTIFIER === "console" ? consoleNotifier : noopNotifier;
}
