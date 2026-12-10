/**
 * Short-lived in-memory cache for dashboard numbers.
 *
 * - Lives per server instance (per Worker isolate / Node process); it never holds personal lead data, only counts.
 * - Entries expire after TTL_MS, so a different instance can show numbers up to that old. The dashboard says so.
 * - Any change to leads, demos, follow-ups or users made on this instance clears it immediately, so the person who
 *   just edited a record never sees stale numbers.
 * - It is only reached after the dashboard's role check, and the key includes every filter.
 */
export const TTL_MS = 30_000;
const MAX_ENTRIES = 50;

const entries = new Map<string, { at: number; value: Promise<unknown> }>();

export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = entries.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.value as Promise<T>;
  if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value as string);
  const value = load();
  entries.set(key, { at: now, value });
  // A failed load must not be served again.
  value.catch(() => {
    if (entries.get(key)?.value === value) entries.delete(key);
  });
  return value;
}

export function invalidateDashboardCache() {
  entries.clear();
}
