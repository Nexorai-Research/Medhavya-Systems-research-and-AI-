/**
 * Cloudflare entry point: the OpenNext worker, plus byte-range support for the clips under /videos.
 * Workers static assets answer a Range request with the whole file (200). iOS Safari only plays video served in
 * ranges (206), so without this a first-time visitor sees the poster and no footage.
 * wrangler.jsonc sends /videos/* here first (assets.run_worker_first).
 */
import openNext from "./.open-next/worker.js";

/** "bytes=0-99", "bytes=100-" or "bytes=-500" to inclusive offsets; null when it cannot be satisfied. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(size - Number(match[2]), 0);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}

async function serveClip(request, env) {
  const range = request.method === "GET" ? request.headers.get("range") : null;
  // A ranged request is answered from the whole file, so it is fetched without the visitor's headers.
  const asset = await env.ASSETS.fetch(range ? new Request(request.url) : request);
  const headers = new Headers(asset.headers);
  headers.set("accept-ranges", "bytes");
  if (!range || asset.status !== 200) return new Response(asset.body, { status: asset.status, headers });

  const file = await asset.arrayBuffer();
  const part = parseRange(range, file.byteLength);
  if (!part) {
    headers.set("content-range", `bytes */${file.byteLength}`);
    headers.delete("content-length");
    return new Response(null, { status: 416, headers });
  }
  headers.set("content-range", `bytes ${part.start}-${part.end}/${file.byteLength}`);
  headers.set("content-length", String(part.end - part.start + 1));
  return new Response(file.slice(part.start, part.end + 1), { status: 206, headers });
}

const worker = {
  fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/videos/")) return pathname.endsWith(".mp4") ? serveClip(request, env) : env.ASSETS.fetch(request);
    return openNext.fetch(request, env, ctx);
  },
};

export default worker;
