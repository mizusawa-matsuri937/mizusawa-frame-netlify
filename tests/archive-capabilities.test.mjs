import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { emailIsAllowed, hashEmail } from "../app/lib/auth-core.ts";
import { archiveAssetsQuery, canReadMediaAsset } from "../app/lib/media-access.ts";
import { deleteMediaObjects, mediaObjectKeys, rollbackUploadedObjects } from "../app/lib/media-storage.ts";
import {
  normalizeReactionInput,
  parseByteRange,
  validateMetadata,
  validateOriginalFile,
} from "../app/lib/media-validation.ts";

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

test("normalizes and hashes identities before owner and reaction checks", async () => {
  assert.equal(await hashEmail("  Owner@Example.COM "), await hashEmail("owner@example.com"));
  assert.equal(emailIsAllowed(" Owner@example.com ", "viewer@example.com, OWNER@example.com"), true);
  assert.equal(emailIsAllowed("someone@example.com", "viewer@example.com, owner@example.com"), false);
});

test("keeps drafts private while owners can preview and manage them", () => {
  assert.match(archiveAssetsQuery(false), /WHERE status = 'published'/);
  assert.doesNotMatch(archiveAssetsQuery(true), /WHERE status/);
  assert.equal(canReadMediaAsset("draft", false), false);
  assert.equal(canReadMediaAsset("draft", true), true);
  assert.equal(canReadMediaAsset("published", false), true);
});

test("rolls back uploaded objects and deletes every unique stored file", async () => {
  const calls = [];
  const bucket = { async delete(keys) { calls.push(keys); } };
  await rollbackUploadedObjects(bucket, ["a", "b", "a"]);
  assert.deepEqual(calls.shift(), ["a", "b"]);
  const stored = {
    object_key: "original",
    preview_640_key: "preview-640",
    preview_1280_key: "poster-and-preview",
    blur_key: "blur",
    poster_key: "poster-and-preview",
  };
  assert.deepEqual(mediaObjectKeys(stored), ["original", "preview-640", "poster-and-preview", "blur"]);
  await deleteMediaObjects(bucket, stored);
  assert.deepEqual(calls.shift(), ["original", "preview-640", "poster-and-preview", "blur"]);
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
