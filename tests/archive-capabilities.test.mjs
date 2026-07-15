import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createClient as createNodeClient } from "@libsql/client";
import { ensureDatabaseSchema, getDatabase, setDatabaseClientFactoryForTests } from "../db/index.ts";
import { emailIsAllowed, hashEmail } from "../app/lib/auth-core.ts";
import { archiveAssetsQuery, canReadMediaAsset } from "../app/lib/media-access.ts";
import { mediaObjectKeys, storedKeysFromUpload, uploadObjectKeys } from "../app/lib/media-storage.ts";
import { buildUploadObjects, createUploadManifest } from "../app/lib/object-storage.ts";
import { verifyWriteRequest } from "../app/lib/request-security.ts";
import { optimisticInteraction } from "../app/lib/reactions.ts";
import { materializeSeries } from "../app/lib/series-server.ts";
import { validateSeriesInput } from "../app/lib/series-validation.ts";
import {
  normalizeReactionInput,
  parseByteRange,
  validateMetadata,
  validateOriginalFile,
  validateUploadDescriptors,
} from "../app/lib/media-validation.ts";
import { uploadSessionExpired } from "../app/lib/upload-session.ts";

setDatabaseClientFactoryForTests(createNodeClient);

const validMetadata = {
  type: "photo",
  title: "雨后的一束光",
  date: "2026-07-13",
  album: "新作",
  place: "上海",
  longitude: 121.4737,
  latitude: 31.2304,
  categories: ["城市"],
  moods: ["宁静"],
  width: 2400,
  height: 1600,
  palette: ["#111111", "#777777", "#eeeeee"],
  exif: {},
  originalName: "frame.jpg",
};

test("validates media metadata, formats and upload limits", () => {
  assert.deepEqual(validateMetadata(validMetadata).categories, ["城市"]);
  assert.throws(() => validateMetadata({ ...validMetadata, title: "" }), /标题/);
  assert.throws(() => validateMetadata({ ...validMetadata, longitude: 181 }), /经度/);
  assert.throws(() => validateMetadata({ ...validMetadata, categories: [] }), /分类/);
  assert.doesNotThrow(() => validateOriginalFile({ type: "image/jpeg", size: 1024 }, "photo"));
  assert.throws(() => validateOriginalFile({ type: "image/heic", size: 1024 }, "photo"), /格式/);
  assert.throws(() => validateOriginalFile({ type: "video/mp4", size: 91 * 1024 * 1024 }, "video"), /90 MB/);
});

test("normalizes one reaction per viewer and enforces five-star bounds", () => {
  assert.deepEqual(normalizeReactionInput({ rating: 5 }, { rating: 3, favorite: true }), { rating: 5, favorite: true });
  assert.deepEqual(normalizeReactionInput({ favorite: false }, { rating: 4, favorite: true }), { rating: 4, favorite: false });
  assert.deepEqual(normalizeReactionInput({ rating: null, favorite: false }), { rating: null, favorite: false });
  assert.throws(() => normalizeReactionInput({ rating: 0 }), /1—5/);
  assert.throws(() => normalizeReactionInput({ rating: 6 }), /1—5/);
  assert.throws(() => normalizeReactionInput({ rating: 3.5 }), /整数/);
});

test("calculates optimistic rating and favorite aggregates without double counting", () => {
  const current = { average: 4, ratingCount: 2, favoriteCount: 3, viewerRating: 3, viewerFavorite: false };
  assert.deepEqual(optimisticInteraction(current, { rating: 5 }), {
    average: 5,
    ratingCount: 2,
    favoriteCount: 3,
    viewerRating: 5,
    viewerFavorite: false,
  });
  assert.deepEqual(optimisticInteraction(current, { rating: null, favorite: true }), {
    average: 5,
    ratingCount: 1,
    favoriteCount: 4,
    viewerRating: null,
    viewerFavorite: true,
  });
});

test("validates curated series and materializes their public work counts", () => {
  assert.deepEqual(validateSeriesInput({ title: "济州岛", slug: "jeju-island", description: "海岸记录", coverMediaId: null, sortOrder: 10, status: "published" }), {
    title: "济州岛", slug: "jeju-island", description: "海岸记录", coverMediaId: null, sortOrder: 10, status: "published",
  });
  assert.throws(() => validateSeriesInput({ title: "无效", slug: "中文 链接", sortOrder: 0 }), /系列链接/);
  const sample = [{
    id: "wuzhen-sign", type: "photo", origin: "bundled", status: "published", editable: false,
    title: "乌镇的灯在藤蔓间亮起", date: "2026-02-27", album: "乌镇", place: "乌镇",
    coordinates: [120.48, 30.74], categories: ["旅行"], moods: ["宁静"], src: "/wuzhen.webp",
    width: 4608, height: 3072, palette: ["#111111", "#777777", "#eeeeee"],
    exif: { camera: "", lens: "", focalLength: "", aperture: "", shutter: "", iso: "" },
    interaction: { average: null, ratingCount: 0, favoriteCount: 0, viewerRating: null, viewerFavorite: false },
  }];
  const rows = [{ id: "series-wuzhen", album_key: "乌镇", slug: "wuzhen-lights", title: "乌镇", description: "灯与藤蔓", cover_media_id: "wuzhen-sign", sort_order: 1, status: "published", created_by: null, created_at: "", updated_at: "" }];
  const result = materializeSeries(rows, sample, false);
  assert.equal(result[0].mediaCount, 1);
  assert.equal(result[0].coverMediaId, "wuzhen-sign");
  assert.equal(result[0].dateStart, "2026-02-27");
});

test("normalizes and hashes identities before owner and reaction checks", async () => {
  assert.equal(await hashEmail("  Owner@Example.COM "), await hashEmail("owner@example.com"));
  assert.equal(emailIsAllowed(" Owner@example.com ", "viewer@example.com, OWNER@example.com"), true);
  assert.equal(emailIsAllowed("someone@example.com", "viewer@example.com, owner@example.com"), false);
});

test("separates anonymous, signed-in viewer and sole-owner authorization", () => {
  const owners = "owner@example.com";
  assert.equal(emailIsAllowed("", owners), false);
  assert.equal(emailIsAllowed("viewer@example.com", owners), false);
  assert.equal(emailIsAllowed("owner@example.com", owners), true);
});

test("preserves the original water transition choreography while warming assets", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  const experience = await readFile(new URL("../app/PhotographyExperience.tsx", import.meta.url), "utf8");

  assert.match(css, /animation:\s*radialPageReveal 3\.24s linear forwards/);
  assert.match(css, /animation:\s*transitionLens 3\.24s linear forwards/);
  assert.match(css, /animation:\s*transitionRipple 3\.24s linear forwards/);
  assert.match(css, /water-transition__ring--two \{ animation-delay: \.28s; \}/);
  assert.match(css, /water-transition__ring--three \{ animation-delay: \.38s; \}/);
  assert.match(experience, /filter:\s*"blur\(10px\)"/);
  assert.match(experience, /transition=\{\{ duration: 0\.8, ease:/);
  assert.match(experience, /\}, 180\);/);
  assert.match(experience, /\}, 3820\);/);

  assert.match(experience, /warmViewAssets/);
  assert.match(experience, /decoding="async"/);
  assert.doesNotMatch(experience, /VIEW_TRANSITION_TOTAL_MS|RIPPLE_MAX_DIAMETER/);
});

test("keeps drafts private while owners can preview and manage them", () => {
  assert.match(archiveAssetsQuery(false), /WHERE status = 'published'/);
  assert.doesNotMatch(archiveAssetsQuery(true), /WHERE status/);
  assert.equal(canReadMediaAsset("draft", false), false);
  assert.equal(canReadMediaAsset("draft", true), true);
  assert.equal(canReadMediaAsset("published", false), true);
});

test("builds isolated B2 object keys and signed PUT manifests", async () => {
  process.env.MEDIA_PREFIX = "preview-test";
  process.env.B2_ENDPOINT = "https://s3.us-west-004.backblazeb2.com";
  process.env.B2_REGION = "us-west-004";
  process.env.B2_KEY_ID = "test-key-id";
  process.env.B2_APPLICATION_KEY = "test-application-key";
  process.env.B2_BUCKET_NAME = "mizusawa-frame-test";
  const descriptors = validateUploadDescriptors({
    original: { type: "image/jpeg", size: 1024, name: "frame.jpg" },
    preview640: { type: "image/webp", size: 512 },
    preview1280: { type: "image/webp", size: 768 },
    blur: { type: "image/webp", size: 64 },
  }, "photo");
  const files = buildUploadObjects("media-id", descriptors);
  assert.match(files.original.key, /^preview-test\/media\/media-id\/original\.jpg$/);
  assert.equal(uploadObjectKeys(files).length, 4);
  const uploads = await createUploadManifest(files);
  const originalUpload = new URL(uploads.original.url);
  assert.equal(originalUpload.host, "s3.us-west-004.backblazeb2.com");
  assert.equal(originalUpload.pathname, "/mizusawa-frame-test/preview-test/media/media-id/original.jpg");
  assert.equal(originalUpload.searchParams.get("X-Amz-Algorithm"), "AWS4-HMAC-SHA256");
  assert.equal(uploads.original.method, "PUT");
  assert.deepEqual(uploads.original.headers, { "Content-Type": "image/jpeg" });
  assert.deepEqual(storedKeysFromUpload(files, false), {
    object_key: files.original.key,
    preview_640_key: files.preview640.key,
    preview_1280_key: files.preview1280.key,
    blur_key: files.blur.key,
    poster_key: null,
  });
  const stored = {
    object_key: "original",
    preview_640_key: "preview-640",
    preview_1280_key: "poster-and-preview",
    blur_key: "blur",
    poster_key: "poster-and-preview",
  };
  assert.deepEqual(mediaObjectKeys(stored), ["original", "preview-640", "poster-and-preview", "blur"]);
  assert.throws(() => validateUploadDescriptors({
    original: { type: "video/mp4", size: 91 * 1024 * 1024 },
    preview640: { type: "image/webp", size: 512 },
    preview1280: { type: "image/webp", size: 768 },
    blur: { type: "image/webp", size: 64 },
  }, "video"), /90 MB/);
});

test("rejects cross-origin writes and expires stale upload sessions", () => {
  const rejected = verifyWriteRequest(new Request("https://archive.example/api/media", {
    method: "POST",
    headers: { Origin: "https://attacker.example" },
  }));
  assert.equal(rejected?.status, 403);
  assert.equal(verifyWriteRequest(new Request("https://archive.example/api/media", {
    method: "POST",
    headers: { Origin: "https://archive.example" },
  })), null);
  process.env.DEPLOY_PRIME_URL = "https://b2-migration--mizusawa-frame.netlify.app";
  try {
    assert.equal(verifyWriteRequest(new Request("https://deploy-id--mizusawa-frame.netlify.app/api/media", {
      method: "POST",
      headers: { Origin: "https://b2-migration--mizusawa-frame.netlify.app" },
    })), null);
    assert.equal(verifyWriteRequest(new Request("https://deploy-id--mizusawa-frame.netlify.app/api/media", {
      method: "POST",
      headers: { Origin: "https://attacker.example" },
    }))?.status, 403);
  } finally {
    delete process.env.DEPLOY_PRIME_URL;
  }
  assert.equal(uploadSessionExpired({ expires_at: "2026-01-01T00:00:00.000Z" }, Date.parse("2026-01-02T00:00:00.000Z")), true);
});

test("persists one reaction per user and aggregates ratings in libSQL", async () => {
  process.env.TURSO_DATABASE_URL = "file::memory:";
  delete process.env.TURSO_AUTH_TOKEN;
  const database = await getDatabase();
  await ensureDatabaseSchema(database);
  await database.batch([
    database.prepare("INSERT INTO media_reactions (media_id, user_key, rating, favorite) VALUES (?, ?, ?, ?)").bind("frame", "viewer-a", 5, 1),
    database.prepare("INSERT INTO media_reactions (media_id, user_key, rating, favorite) VALUES (?, ?, ?, ?)").bind("frame", "viewer-b", 3, 0),
  ]);
  await database.prepare(`INSERT INTO media_reactions (media_id, user_key, rating, favorite)
    VALUES (?, ?, ?, ?) ON CONFLICT (media_id, user_key) DO UPDATE SET rating = excluded.rating`)
    .bind("frame", "viewer-a", 4, 1).run();
  const aggregate = await database.prepare(`SELECT AVG(rating) AS average, COUNT(rating) AS rating_count,
    SUM(CASE WHEN favorite = 1 THEN 1 ELSE 0 END) AS favorite_count FROM media_reactions WHERE media_id = ?`)
    .bind("frame").first();
  assert.equal(aggregate.average, 3.5);
  assert.equal(aggregate.rating_count, 2);
  assert.equal(aggregate.favorite_count, 1);
});

test("uses the platform-neutral libSQL client in the Netlify runtime bundle", async () => {
  const source = await readFile(new URL("../db/index.ts", import.meta.url), "utf8");
  assert.match(source, /@libsql\/client\/web/);
  assert.doesNotMatch(source, /from ["']@libsql\/client["']/);
});

test("parses byte ranges used for video seeking", () => {
  assert.deepEqual(parseByteRange("bytes=100-199", 1000), { offset: 100, length: 100 });
  assert.deepEqual(parseByteRange("bytes=900-", 1000), { offset: 900, length: 100 });
  assert.deepEqual(parseByteRange("bytes=-64", 1000), { offset: 936, length: 64 });
  assert.equal(parseByteRange("bytes=1000-1100", 1000), "invalid");
  assert.equal(parseByteRange("bytes=0-1,4-5", 1000), "invalid");
});

test("migration contains durable media and reaction constraints", async () => {
  const sql = await readFile(new URL("../drizzle/0000_young_misty_knight.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE `media_assets`/);
  assert.match(sql, /CREATE TABLE `media_reactions`/);
  assert.match(sql, /PRIMARY KEY\(`media_id`, `user_key`\)/);
  assert.match(sql, /rating.*>= 1.*<= 5/s);
  assert.match(sql, /media_assets_status_date_idx/);
});

test("series migration contains durable catalog and public ordering constraints", async () => {
  const sql = await readFile(new URL("../drizzle/0001_same_vindicator.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE `media_series`/);
  assert.match(sql, /media_series_album_key_idx/);
  assert.match(sql, /media_series_slug_idx/);
  assert.match(sql, /media_series_status_sort_idx/);
});

test("upload-session migration supports expiry cleanup and completion state", async () => {
  const sql = await readFile(new URL("../drizzle/0002_condemned_hawkeye.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE `upload_sessions`/);
  assert.match(sql, /upload_sessions_expiry_idx/);
  assert.match(sql, /pending.*completed.*cancelled/s);
});
