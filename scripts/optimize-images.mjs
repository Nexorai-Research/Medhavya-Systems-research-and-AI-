// Builds the responsive photo variants served to phones and tablets.
// Run after adding or replacing a photo under public/images: node scripts/optimize-images.mjs
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const WIDTHS = [750, 1280];

async function* jpgs(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* jpgs(file);
    else if (file.endsWith(".jpg")) yield file;
  }
}

for await (const file of jpgs(path.join(root, "public/images"))) {
  for (const width of WIDTHS) {
    const out = file.replace(/\.jpg$/, `-${width}.webp`);
    await sharp(file).resize({ width }).webp({ quality: 74 }).toFile(out);
    console.log(path.relative(root, out), Math.round((await stat(out)).size / 1024), "KB");
  }
}

// The logo the home/about particle animation draws; it is never shown wider than about 640 px.
await sharp(path.join(root, "public/brand/medhavya-mark-hd.png"))
  .resize({ width: 640 })
  .webp({ quality: 90, alphaQuality: 100 })
  .toFile(path.join(root, "public/brand/medhavya-mark-hd.webp"));
