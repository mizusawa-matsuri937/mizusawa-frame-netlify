import { execFile } from "node:child_process";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import exifr from "exifr";
import sharp from "sharp";
import { expectedMediaCount, sourceManifest } from "./media-manifest.mjs";

const execFileAsync = promisify(execFile);
const ROOT = process.env.MEDIA_SOURCE_ROOT ?? "";
const OUT = path.resolve("public/media");
const DATA_OUT = path.resolve("app/data/media.generated.json");
const OG_OUT = path.resolve("public/og.png");
const TMP = path.resolve(".media-tmp");
const PHOTO_PATTERN = /\.(?:jpe?g|heic)$/i;

function hex(value) {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
}

function tint(color, amount) {
  return `#${hex(color.r + amount)}${hex(color.g + amount)}${hex(color.b + amount)}`;
}

function normalizeRelative(value) {
  return value.split(path.sep).join("/");
}

async function listSourcePhotos(directory) {
  const photos = [];
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) photos.push(...await listSourcePhotos(absolute));
    if (entry.isFile() && PHOTO_PATTERN.test(entry.name) && !entry.name.startsWith("._")) {
      photos.push(normalizeRelative(path.relative(ROOT, absolute)));
    }
  }
  return photos;
}

async function validateManifest() {
  const actual = (await listSourcePhotos(ROOT)).sort();
  const declared = sourceManifest.map((item) => item.relativePath).sort();
  const actualSet = new Set(actual);
  const declaredSet = new Set(declared);
  const missing = declared.filter((item) => !actualSet.has(item));
  const unlisted = actual.filter((item) => !declaredSet.has(item));

  if (sourceManifest.length !== expectedMediaCount || actual.length !== expectedMediaCount || missing.length || unlisted.length) {
    throw new Error([
      `Media manifest mismatch: expected ${expectedMediaCount}, declared ${sourceManifest.length}, found ${actual.length}.`,
      missing.length ? `Missing: ${missing.join(", ")}` : "",
      unlisted.length ? `Unlisted: ${unlisted.join(", ")}` : "",
    ].filter(Boolean).join("\n"));
  }

  if (new Set(sourceManifest.map((item) => item.id)).size !== sourceManifest.length) {
    throw new Error("Media IDs must be unique.");
  }
}

function exifDate(value) {
  if (!(value instanceof Date) || Number.isNaN(value.valueOf())) return null;
  return value.toISOString().slice(0, 10);
}

async function parseExif(source) {
  try {
    return (await exifr.parse(source, [
      "Make", "Model", "LensModel", "FNumber", "ExposureTime", "ISO", "FocalLength", "DateTimeOriginal", "CreateDate",
    ])) ?? {};
  } catch {
    return {};
  }
}

async function makeReadableSource(item, source) {
  if (!/\.heic$/i.test(source)) return source;
  const converted = path.join(TMP, `${item.id}.jpg`);
  await execFileAsync("/usr/bin/sips", ["-s", "format", "jpeg", source, "--out", converted], { maxBuffer: 1024 * 1024 * 4 });
  return converted;
}

async function focalCrop(buffer, sourceWidth, sourceHeight, width, height, focus, output, zoom = 1) {
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * zoom;
  const resizedWidth = Math.ceil(sourceWidth * scale);
  const resizedHeight = Math.ceil(sourceHeight * scale);
  const left = Math.max(0, Math.min(resizedWidth - width, Math.round(focus[0] * resizedWidth - width / 2)));
  const top = Math.max(0, Math.min(resizedHeight - height, Math.round(focus[1] * resizedHeight - height / 2)));

  await sharp(buffer)
    .resize(resizedWidth, resizedHeight, { fit: "fill" })
    .extract({ left, top, width, height })
    .webp({ quality: 88, effort: 4 })
    .toFile(output);
}

async function processPhoto(item) {
  const source = path.join(ROOT, item.relativePath);
  await stat(source);
  const parsed = /\.heic$/i.test(source) ? {} : await parseExif(source);
  const readableSource = await makeReadableSource(item, source);
  const { data: normalized, info } = await sharp(readableSource, { failOn: "none" })
    .rotate()
    .jpeg({ quality: 96, chromaSubsampling: "4:4:4" })
    .toBuffer({ resolveWithObject: true });
  const stats = await sharp(normalized).resize({ width: 96, withoutEnlargement: true }).stats();
  const dominant = stats.dominant;

  const srcSet = [];
  for (const width of [640, 1280, 2400]) {
    const file = `${item.id}-${width}.webp`;
    const result = await sharp(normalized)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: width === 2400 ? 85 : 81, effort: 4 })
      .toFile(path.join(OUT, file));
    srcSet.push({ width: result.width, src: `/media/${file}` });
  }

  const blurFile = `${item.id}-blur.webp`;
  await sharp(normalized).resize({ width: 32 }).blur(1.2).webp({ quality: 36 }).toFile(path.join(OUT, blurFile));

  let hero;
  if (item.hero) {
    const desktopFile = `${item.id}-hero-desktop.webp`;
    const mobileFile = `${item.id}-hero-mobile.webp`;
    await focalCrop(normalized, info.width, info.height, 2400, 1350, item.hero.desktopFocus, path.join(OUT, desktopFile));
    await focalCrop(normalized, info.width, info.height, 1080, 1920, item.hero.mobileFocus, path.join(OUT, mobileFile), item.hero.mobileZoom ?? 1);
    hero = { desktopSrc: `/media/${desktopFile}`, mobileSrc: `/media/${mobileFile}` };
  }

  const date = item.date ?? exifDate(parsed.DateTimeOriginal) ?? exifDate(parsed.CreateDate);
  if (!date) throw new Error(`Missing date for ${item.id}`);

  const { relativePath: _relativePath, cameraOverride: _cameraOverride, hero: _hero, ...publicItem } = item;
  return {
    ...publicItem,
    date,
    type: "photo",
    src: srcSet.at(-1).src,
    srcSet,
    blur: `/media/${blurFile}`,
    hero,
    width: info.width,
    height: info.height,
    palette: [tint(dominant, -42), tint(dominant, 0), tint(dominant, 46)],
    exif: {
      camera: item.cameraOverride || [parsed.Make, parsed.Model].filter(Boolean).join(" ") || "MIZUSAWA ARCHIVE",
      lens: parsed.LensModel || "—",
      focalLength: parsed.FocalLength ? `${Math.round(parsed.FocalLength)} mm` : "—",
      aperture: parsed.FNumber ? `f/${Number(parsed.FNumber).toFixed(1)}` : "—",
      shutter: parsed.ExposureTime ? (parsed.ExposureTime < 1 ? `1/${Math.round(1 / parsed.ExposureTime)} s` : `${parsed.ExposureTime} s`) : "—",
      iso: parsed.ISO ? `ISO ${parsed.ISO}` : "—",
    },
  };
}

async function makeSocialCard() {
  const source = path.join(OUT, "jeju-copper-sea-hero-desktop.webp");
  const overlay = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#050505" stop-opacity="0.78"/>
          <stop offset="0.58" stop-color="#050505" stop-opacity="0.12"/>
          <stop offset="1" stop-color="#050505" stop-opacity="0.38"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#shade)"/>
      <text x="68" y="105" fill="#f0ece4" font-family="Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="5">MIZUSAWA / FRAME</text>
      <text x="68" y="490" fill="#f0ece4" font-family="Arial, sans-serif" font-size="64" font-weight="400">Photography Archive</text>
      <text x="71" y="540" fill="#d9d2c6" font-family="Arial, sans-serif" font-size="20" letter-spacing="4">2025.08 — 2026.07 · 76 FRAMES</text>
    </svg>
  `);
  await sharp(source)
    .resize(1200, 630, { fit: "cover" })
    .composite([{ input: overlay }])
    .png({ compressionLevel: 9 })
    .toFile(OG_OUT);
}

async function main() {
  await validateManifest();
  await rm(OUT, { recursive: true, force: true });
  await rm(TMP, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await mkdir(TMP, { recursive: true });
  await mkdir(path.dirname(DATA_OUT), { recursive: true });

  const media = [];
  for (const [index, item] of sourceManifest.entries()) {
    console.log(`[${String(index + 1).padStart(2, "0")}/${expectedMediaCount}] ${item.id}`);
    media.push(await processPhoto(item));
  }

  media.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  await writeFile(DATA_OUT, `${JSON.stringify(media, null, 2)}\n`);
  await makeSocialCard();
  await rm(TMP, { recursive: true, force: true });
  console.log(`Prepared ${media.length} photos.`);
}

await main();
