import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { takeTurnstileToken, verifyTurnstile } from "@/lib/turnstile";

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("takeTurnstileToken", () => {
  it("removes the token so the strict lead schema never sees it", () => {
    expect(takeTurnstileToken({ name: "A", turnstileToken: "tok" })).toEqual({ token: "tok", rest: { name: "A" } });
    expect(takeTurnstileToken({ name: "A" })).toEqual({ token: undefined, rest: { name: "A" } });
    expect(takeTurnstileToken("nope").token).toBeUndefined();
    expect(takeTurnstileToken({ turnstileToken: 5 }).token).toBeUndefined();
  });
});

describe("verifyTurnstile", () => {
  it("passes when Cloudflare says success, and sends secret, token and ip", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => reply({ success: true }));
    expect(await verifyTurnstile("tok", { secret: "sec", remoteIp: "1.2.3.4", fetchImpl })).toBe("passed");
    const form = fetchImpl.mock.calls[0][1]?.body as URLSearchParams;
    expect(form.get("secret")).toBe("sec");
    expect(form.get("response")).toBe("tok");
    expect(form.get("remoteip")).toBe("1.2.3.4");
  });

  it("fails on a missing token without calling Cloudflare, and on success:false", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => reply({ success: false }));
    expect(await verifyTurnstile(undefined, { secret: "s", fetchImpl })).toBe("failed");
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(await verifyTurnstile("tok", { secret: "s", fetchImpl })).toBe("failed");
  });

  it("reports 'unavailable' (not 'failed') when Cloudflare is down, so genuine leads are not lost", async () => {
    expect(await verifyTurnstile("t", { secret: "s", fetchImpl: vi.fn<typeof fetch>(async () => reply({}, 503)) })).toBe("unavailable");
    expect(await verifyTurnstile("t", { secret: "s", fetchImpl: vi.fn<typeof fetch>(async () => Promise.reject(new Error("net"))) })).toBe("unavailable");
  });
});
