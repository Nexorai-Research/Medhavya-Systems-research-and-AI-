import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminAlertEmail, escapeHtml, singleLine, visitorConfirmationEmail, VISITOR_SUBJECT } from "@/features/leads/email";
import { createEmailNotifier, parseEmailList } from "@/features/leads/notifier";
import type { LeadRecord } from "@/features/leads/store";
import { envSchema } from "@/lib/env";

const lead = {
  reference: "MS-ABC1234567",
  enquiryType: "ProductDemo",
  name: "Asha Rao",
  email: "asha@example.com",
  phone: "+911234567890",
  organization: "Acme",
  message: "A private message that must never reach the admin alert.",
  marketingOptIn: false,
  status: "New",
  assignedTo: null,
  consent: { privacyAcknowledgedAt: "2026-01-01T00:00:00.000Z", marketingOptIn: false },
  fingerprint: "secret-fingerprint",
  createdAt: "2026-01-01T06:30:00.000Z",
  updatedAt: "2026-01-01T06:30:00.000Z",
} as unknown as LeadRecord;

const okResponse = () => new Response('{"id":"x"}', { status: 200 });

describe("email templates", () => {
  it("admin alert lists exactly the five agreed fields and no personal data", () => {
    const mail = adminAlertEmail(lead, "https://example.test/admin/collections/leads");
    for (const label of ["Reference", "Enquiry Type", "Status", "Assigned To", "Created At"]) expect(mail.html).toContain(label);
    expect(mail.html).toContain("MS-ABC1234567");
    expect(mail.html).toContain("Product demo");
    expect(mail.html).toContain("Unassigned");
    for (const secret of ["Asha", "asha@example.com", "+911234567890", "private message", "Acme", "secret-fingerprint"]) {
      expect(mail.html).not.toContain(secret);
      expect(mail.text).not.toContain(secret);
    }
  });

  it("converts the submission time to IST", () => {
    expect(adminAlertEmail(lead).text).toContain("12:00 pm IST");
  });

  it("visitor confirmation uses the agreed subject and wording", () => {
    const mail = visitorConfirmationEmail(lead);
    expect(mail.subject).toBe(VISITOR_SUBJECT);
    expect(mail.subject).toBe("Thank You for Contacting Medhavya Systems – Enquiry Received");
    expect(mail.text).toContain("Hi Asha Rao,");
    expect(mail.text).toContain("Reference: MS-ABC1234567");
    expect(mail.text).toContain("Status: New");
    expect(mail.text).toContain("Best Regards,\nMedhavya Systems\nSupport Team");
    expect(mail.text).not.toContain("Medhavi ");
  });

  it("escapes visitor-supplied values (no HTML or header injection)", () => {
    const evil = { ...lead, name: 'Bob <script>alert(1)</script>\r\nBcc: x@evil.test' } as LeadRecord;
    const mail = visitorConfirmationEmail(evil);
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.text).not.toMatch(/\r|\nBcc:/);
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
    expect(singleLine("a\r\nb c")).toBe("a b c");
  });
});

describe("parseEmailList", () => {
  it("keeps valid addresses and drops junk", () => {
    expect(parseEmailList(" a@x.in , not-an-email,b@y.com ,, ")).toEqual(["a@x.in", "b@y.com"]);
    expect(parseEmailList(undefined)).toEqual([]);
  });
});

describe("email notifier (Resend)", () => {
  beforeEach(() => void vi.spyOn(console, "log").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("sends one alert to all admins and one confirmation to the visitor, in parallel", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => okResponse());
    await createEmailNotifier({ apiKey: "re_test", from: "Medhavya <no-reply@x.in>", adminTo: ["a@x.in", "b@x.in"], fetchImpl: fetchImpl as unknown as typeof fetch }).notify(lead);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const calls = fetchImpl.mock.calls.map(([url, init]) => ({ url, init: init as RequestInit, body: JSON.parse(String((init as RequestInit).body)) }));
    for (const c of calls) {
      expect(c.url).toBe("https://api.resend.com/emails");
      expect((c.init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
      expect(c.body.from).toBe("Medhavya <no-reply@x.in>");
      expect(c.init.redirect).toBe("error");
    }
    const admin = calls.find((c) => c.body.to.length === 2)!;
    const visitor = calls.find((c) => c.body.to[0] === "asha@example.com")!;
    expect(admin.body.to).toEqual(["a@x.in", "b@x.in"]);
    expect(visitor.body.subject).toBe(VISITOR_SUBJECT);
  });

  it("still emails the visitor when no admin recipient is configured", async () => {
    const fetchImpl = vi.fn(async () => okResponse());
    await createEmailNotifier({ apiKey: "k", from: "f@x.in", adminTo: [], fetchImpl: fetchImpl as unknown as typeof fetch }).notify(lead);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("one failing message does not stop the other, and the error carries no personal data", async () => {
    const fetchImpl = vi.fn(async (_u: unknown, init?: RequestInit) => {
      const to = JSON.parse(String(init?.body)).to as string[];
      return to.includes("asha@example.com") ? new Response("nope", { status: 422 }) : okResponse();
    });
    const notifier = createEmailNotifier({ apiKey: "k", from: "f@x.in", adminTo: ["a@x.in"], fetchImpl: fetchImpl as unknown as typeof fetch });
    const error = await notifier.notify(lead).then(
      () => null,
      (e: Error) => e,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(error?.message).toBe("visitor email responded with HTTP 422");
    expect(error?.message).not.toContain("asha@example.com");
  });

  it("times out instead of hanging the submission", async () => {
    const fetchImpl = vi.fn((_u: unknown, init?: RequestInit) => new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("aborted")))));
    const error = await createEmailNotifier({ apiKey: "k", from: "f@x.in", adminTo: [], timeoutMs: 20, fetchImpl: fetchImpl as unknown as typeof fetch })
      .notify(lead)
      .then(
        () => null,
        (e: Error) => e,
      );
    expect(error?.message).toBe("visitor email timed out");
  });
});

describe("env for the email notifier", () => {
  it("accepts the email mode and never requires the Resend variables (a missing key must not break the site)", () => {
    expect(envSchema.safeParse({ LEAD_NOTIFIER: "email" }).success).toBe(true);
    expect(envSchema.safeParse({ LEAD_NOTIFIER: "email", RESEND_API_KEY: "", LEAD_EMAIL_FROM: "", LEAD_ADMIN_EMAILS: "" }).success).toBe(true);
    expect(envSchema.safeParse({ LEAD_NOTIFIER: "email", LEAD_ADMIN_EMAILS: "garbage" }).success).toBe(true);
  });
});

describe("per-address confirmation throttle", () => {
  beforeEach(() => void vi.spyOn(console, "log").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("skips only the visitor confirmation when the address is throttled; the admin alert still goes out", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => okResponse());
    await createEmailNotifier({ apiKey: "k", from: "f@x.in", adminTo: ["a@x.in"], fetchImpl, allowVisitorEmail: async () => false }).notify(lead);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).to).toEqual(["a@x.in"]);
  });
});
