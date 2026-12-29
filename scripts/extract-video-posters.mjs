// Saves the first frame of each hero clip as a small WebP, shown while the clip loads (or instead of it on slow
// connections). Uses the installed Google Chrome to decode H.264. Run after replacing a clip:
//   node scripts/extract-video-posters.mjs
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..", "public");
const clips = [
  "videos/agro360ai-hero.mp4",
  ...(
    await Promise.all(
      ["videos/heroes", "videos/solutions"].map(async (dir) => (await readdir(path.join(root, dir))).filter((f) => f.endsWith(".mp4")).map((f) => `${dir}/${f}`)),
    )
  ).flat(),
];

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.route("http://posters.local/**", async (route) => {
  const name = new URL(route.request().url()).pathname.slice(1);
  await route.fulfill(name ? { body: await readFile(path.join(root, name)), contentType: "video/mp4" } : { body: "<!doctype html>", contentType: "text/html" });
});
await page.goto("http://posters.local/");
for (const clip of clips) {
  const png = await page.evaluate(async (src) => {
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.src = src;
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(new Error("cannot decode " + src));
    });
    const canvas = Object.assign(document.createElement("canvas"), { width: video.videoWidth, height: video.videoHeight });
    canvas.getContext("2d").drawImage(video, 0, 0);
    return canvas.toDataURL("image/png").split(",")[1];
  }, `http://posters.local/${clip}`);
  const out = path.join(root, clip.replace(/\.mp4$/, ".webp"));
  await sharp(Buffer.from(png, "base64")).resize({ width: 960, withoutEnlargement: true }).webp({ quality: 62 }).toFile(out);
  console.log(clip, Math.round((await stat(out)).size / 1024), "KB");
}
await browser.close();
