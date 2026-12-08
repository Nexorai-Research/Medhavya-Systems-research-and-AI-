import "server-only";
import { env } from "@/lib/env";
import { log } from "@/lib/log";

/**
 * Cloudflare Turnstile (CAPTCHA) verification for the enquiry form. Optional by design: it is enforced only when
 * BOTH keys are present, so a half-configured deployment can never block every enquiry.
 *  - TURNSTILE_SECRET_KEY (server secret)
 *  - NEXT_PUBLIC_TURNSTILE_SITE_KEY (public; inlined at build time, so server and browser always agree)
 */
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 4000;

export type TurnstileOutcome = "passed" | "failed" | "unavailable";

export function turnstileEnabled() {
  return Boolean(env().TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

/** Removes the browser-supplied token from the body so the strict lead schema never sees it. */
export function takeTurnstileToken(body: unknown): { token: string | undefined; rest: unknown } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { token: undefined, rest: body };
  const { turnstileToken, ...rest } = body as Record<string, unknown>;
  return { token: typeof turnstileToken === "string" && turnstileToken.length > 0 && turnstileToken.length <= 2048 ? turnstileToken : undefined, rest };
}

/**
 * "failed": Cloudflare says the challenge was not solved (or no token) → reject.
 * "unavailable": Cloudflare could not be reached → the caller lets the enquiry through (rate limits still apply)
 * rather than losing a genuine lead because of a third-party outage.
 */
export async function verifyTurnstile(token: string | undefined, options: { secret: string; remoteIp?: string; fetchImpl?: typeof fetch; timeoutMs?: number }): Promise<TurnstileOutcome> {
  if (!token) return "failed";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? VERIFY_TIMEOUT_MS);
  try {
    const form = new URLSearchParams({ secret: options.secret, response: token });
    if (options.remoteIp && options.remoteIp !== "local") form.set("remoteip", options.remoteIp);
    const res = await (options.fetchImpl ?? fetch)(VERIFY_URL, { method: "POST", body: form, signal: controller.signal, redirect: "error" });
    if (!res.ok) {
      log.warn("turnstile.unavailable", { status: res.status });
      return "unavailable";
    }
    const data = (await res.json()) as { success?: boolean };
    return data.success === true ? "passed" : "failed";
  } catch {
    log.warn("turnstile.unavailable", { reason: controller.signal.aborted ? "timeout" : "network" });
    return "unavailable";
  } finally {
    clearTimeout(timer);
  }
}
