#!/usr/bin/env node
/**
 * The render budget: what the pre-rendered art in public/ may cost a visitor's phone.
 *
 *   node scripts/check-render-budget.mjs        prints every page's totals; exits 1 on a breach
 *
 * Also run by src/__tests__/renderBudget.test.ts, so `npm test` fails on a breach.
 *
 * Frame sequences scrubbed on a canvas (preorder, educators) count every frame, the most the browser could hold; it
 * drops decoded frames under pressure and decodes them again, which is where scrubbing stutters.
 *
 * A WebP is small to download but is unpacked to width x height x 4 bytes in memory, so a 400 KB sprite can take
 * 20-30 MB. The rules:
 *
 *  1. No image passes MAX_SIDE px on either side. Phones' GPUs cap one image at 4096-8192 px; past that the browser
 *     falls back to slow paths and the first play stutters. Lay long sprites out as grids
 *     (scripts/repack-sprite.py), not strips.
 *  2. No one image unpacks to more than MAX_IMAGE_MB.
 *  3. Each page's art stays under its budget: unpacked memory and download. 🟡 at the warn line (printed), 🔴 at the
 *     fail line (exit 1). Low-end phones start killing tabs at around 200-300 MB in all.
 *
 * Image sizes are read from the file headers (WebP, PNG, JPEG), so this needs no dependencies.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");

export const MAX_SIDE = 4096;
export const MAX_IMAGE_MB = 32;
const MB = 1024 * 1024;

/** Default per-page limits: unpacked MB (warn, fail) and download MB of images (warn, fail). */
const LIMITS = { memory: [75, 150], download: [1.5, 3] };

/**
 * The art each page can load, as globs under public/ (`*` within a file name). Desktop and phone variants are counted
 * separately (a visitor gets one), so each page lists one set. A page whose art is over the default limits today gets
 * its current size as a ceiling (`limits`), so it can shrink but never grow.
 */
export const PAGES = [
  { page: "auth (largest scene)", files: ["auth/login-sprite.webp", "auth/login-start.webp", "auth/login.webp"] },
  {
    page: "student dashboard",
    files: ["student/subjects/*.webp", "student/camp/*.webp", "student/dashboard/*.webp"],
  },
  ...[
    ["maths", "maths"],
    ["english", "english"],
    ["science", "science"],
  ].map(([hero, mark]) => ({
    page: `student subject: ${hero}`,
    files: [
      `student/hero/${hero}/scene-1440.webp`,
      `student/hero/${hero}/start-1440.webp`,
      `student/hero/${hero}/progress.webp`,
      `student/wordmarks/${mark}-*.webp`,
    ],
  })),
  {
    page: "student subject: maths (phone)",
    files: ["student/hero/maths/phone.webp", "student/hero/maths/progress-phone.webp", "student/wordmarks/maths-*.webp"],
  },
  { page: "student moments (all, worst case)", files: ["student/moments/*-sprite.webp"], limits: { memory: [175, 250], download: [3, 4] } },
  { page: "preorder scroll scene", files: ["preorder/frames/*.webp"], limits: { memory: [1000, 1100], download: [2.5, 3] } },
  {
    // Over budget today (see the render cost review): a ceiling until the lab sequence is slimmed.
    page: "educators (desktop)",
    files: ["zoovi/educators/lab/*.webp", "zoovi/educators/philo-*/*.webp", "zoovi/educators/*.webp"],
    exclude: [/-m\//],
    limits: { memory: [1700, 1800], download: [18.5, 19] },
  },
  {
    page: "educators (phone)",
    files: ["zoovi/educators/lab-m/*.webp", "zoovi/educators/philo-*-m/*.webp"],
    limits: { memory: [450, 500], download: [6.5, 7] },
  },
];

/** Width and height from an image's header, or null when it isn't a WebP, PNG or JPEG. */
export function imageSize(buf) {
  // WebP: RIFF....WEBP then a VP8 / VP8L / VP8X chunk
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (chunk === "VP8L") {
      const b = buf.readUInt32LE(21);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
    }
    if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    return null;
  }
  // PNG: IHDR is the first chunk
  if (buf.readUInt32BE(0) === 0x89504e47) return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  // JPEG: walk the markers to the first start-of-frame
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) return null;
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

const IMAGE = /\.(webp|png|jpe?g)$/i;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (IMAGE.test(e.name)) out.push(p);
  }
  return out;
}

/** The size of every image under public/, keyed by its path from public/ (forward slashes). */
function readImages() {
  const images = new Map();
  for (const file of walk(PUBLIC)) {
    // The headers are all in the first few KB.
    const fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(64 * 1024);
    fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    const size = imageSize(buf);
    if (!size) continue;
    const rel = path.relative(PUBLIC, file).split(path.sep).join("/");
    images.set(rel, { ...size, bytes: fs.statSync(file).size, memory: size.width * size.height * 4 });
  }
  return images;
}

const globRe = (g) => new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`);

/** Every rule checked against public/: { errors, warnings, pages }. */
export function checkRenderBudget() {
  const images = readImages();
  const errors = [];
  const warnings = [];

  for (const [rel, im] of images) {
    if (im.width > MAX_SIDE || im.height > MAX_SIDE) {
      errors.push(`${rel} is ${im.width}x${im.height}: over ${MAX_SIDE} px a side (re-lay it: scripts/repack-sprite.py)`);
    }
    if (im.memory > MAX_IMAGE_MB * MB) {
      errors.push(`${rel} unpacks to ${(im.memory / MB).toFixed(1)} MB: over ${MAX_IMAGE_MB} MB for one image`);
    }
  }

  const pages = PAGES.map(({ page, files, exclude = [], limits = LIMITS }) => {
    const res = files.map(globRe);
    const hits = [...images].filter(([rel]) => res.some((r) => r.test(rel)) && !exclude.some((x) => x.test(rel)));
    if (!hits.length) errors.push(`${page}: no files match ${files.join(", ")} (moved? update PAGES)`);
    const memory = hits.reduce((t, [, im]) => t + im.memory, 0) / MB;
    const download = hits.reduce((t, [, im]) => t + im.bytes, 0) / MB;
    for (const [what, value, [warn, fail], unit] of [
      ["unpacked memory", memory, limits.memory, "MB"],
      ["download", download, limits.download, "MB"],
    ]) {
      const msg = `${page}: ${what} ${value.toFixed(1)} ${unit}`;
      if (value > fail) errors.push(`${msg}, over its ${fail} ${unit} budget`);
      else if (value > warn) warnings.push(`${msg}, past the ${warn} ${unit} warn line`);
    }
    return { page, files: hits.length, memory, download, limits };
  });

  return { errors, warnings, pages };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { errors, warnings, pages } = checkRenderBudget();
  const dot = (v, [warn, fail]) => (v > fail ? "🔴" : v > warn ? "🟡" : "🟢");
  console.log("page".padEnd(36), "files".padStart(5), "  unpacked".padStart(14), "  download".padStart(14));
  for (const p of pages) {
    console.log(
      p.page.padEnd(36),
      String(p.files).padStart(5),
      `${dot(p.memory, p.limits.memory)} ${p.memory.toFixed(1).padStart(7)} MB`,
      `${dot(p.download, p.limits.download)} ${p.download.toFixed(2).padStart(6)} MB`,
    );
  }
  for (const w of warnings) console.warn(`warn: ${w}`);
  for (const e of errors) console.error(`FAIL: ${e}`);
  console.log(errors.length ? `\n${errors.length} breach(es)` : "\nrender budget OK");
  process.exit(errors.length ? 1 : 0);
}
