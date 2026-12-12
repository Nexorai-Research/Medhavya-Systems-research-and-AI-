import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TTL_MS, cached, invalidateDashboardCache } from "@/cms/dashboard/cache";

describe("dashboard cache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    invalidateDashboardCache();
  });
  afterEach(() => vi.useRealTimers());

  it("loads once per key within the TTL and again after it", async () => {
    const load = vi.fn(async () => Math.random());
    const a = await cached("k", load);
    expect(await cached("k", load)).toBe(a);
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(TTL_MS + 1);
    await cached("k", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps different filters apart", async () => {
    const load = vi.fn(async () => 1);
    await cached('{"status":"New"}', load);
    await cached('{"status":"Pending"}', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("is cleared at once by a data change", async () => {
    const load = vi.fn(async () => 1);
    await cached("k", load);
    invalidateDashboardCache();
    await cached("k", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("never serves a failed load again", async () => {
    const bad = vi.fn(async () => {
      throw new Error("db down");
    });
    await expect(cached("k", bad)).rejects.toThrow("db down");
    const ok = vi.fn(async () => "fine");
    expect(await cached("k", ok)).toBe("fine");
  });
});
