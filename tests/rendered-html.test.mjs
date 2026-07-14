import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/", requestHeaders = {}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html", ...requestHeaders } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the MIZUSAWA / FRAME experience", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>MIZUSAWA \/ FRAME — Photography Archive<\/title>/i);
  assert.match(html, /MIZUSAWA/);
  assert.match(html, /YEAR IN FRAMES/);
  assert.match(html, /摄影展厅/);
  assert.match(html, /OWNER LOGIN/);
  assert.match(html, /signin-with-chatgpt/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);

  const signedInNonOwner = await render("/", { "oai-authenticated-user-email": "viewer@example.com" });
  assert.equal(signedInNonOwner.status, 200);
  assert.match(await signedInNonOwner.text(), /SWITCH OWNER/);
});

test("server-renders public work and curated series permalinks", async () => {
  const work = await render("/work/jeju-copper-sea");
  assert.equal(work.status, 200);
  const workHtml = await work.text();
  assert.match(workHtml, /暮色把海面染成铜色/);
  assert.match(workHtml, /SHARE/);
  assert.match(workHtml, /og:image/);

  const index = await render("/series");
  assert.equal(index.status, 200);
  assert.match(await index.text(), /作品系列/);

  const series = await render("/series/jeju-island");
  assert.equal(series.status, 200);
  const seriesHtml = await series.text();
  assert.match(seriesHtml, /济州岛/);
  assert.match(seriesHtml, /三天的海岸记录/);

  const missing = await render("/work/not-a-real-frame");
  assert.equal(missing.status, 404);
});

test("ships a valid, private 76-photo media catalog", async () => {
  const media = JSON.parse(await readFile(new URL("../app/data/media.generated.json", import.meta.url), "utf8"));
  assert.equal(media.length, 76);
  assert.equal(media.filter((item) => item.type === "photo").length, 76);
  assert.equal(new Set(media.map((item) => item.id)).size, media.length);
  assert.equal(media.filter((item) => item.hero).length, 5);
  assert.doesNotMatch(JSON.stringify(media), /\/Volumes\/|\._|\.m4v|poster/i);

  const monthCounts = Object.fromEntries(media.reduce((months, item) => {
    const month = item.date.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
    return months;
  }, new Map()));
  assert.deepEqual(monthCounts, {
    "2025-08": 8,
    "2025-09": 12,
    "2025-10": 7,
    "2025-11": 6,
    "2025-12": 2,
    "2026-01": 3,
    "2026-02": 1,
    "2026-03": 32,
    "2026-05": 1,
    "2026-07": 4,
  });

  const expectedPlaces = {
    "sunshine-aquarium": "池袋阳光水族馆",
    "shibuya-sky": "涩谷 SKY",
    "asukayama-castle": "飞鸟山公园",
    "tokyo-tower-night": "东京塔",
    "umeda-after-rain": "梅田蓝天大厦",
    "tongji-white-car": "同济大学嘉定校区",
    "jiabei-winter-bench": "嘉北郊野公园",
    "gucun-ferris-wheel": "顾村公园",
    "xunyang-stage-figure": "九江浔阳区",
  };
  for (const [id, place] of Object.entries(expectedPlaces)) {
    assert.equal(media.find((item) => item.id === id)?.place, place);
  }

  for (const item of media) {
    assert.equal("source" in item, false, `${item.id} must not expose its source path`);
    assert.equal("relativePath" in item, false, `${item.id} must not expose its relative source path`);
    assert.equal(item.coordinates.length, 2);
    assert.equal(item.palette.length, 3);
    assert.ok(item.exif.camera);
    await access(new URL(`../public${item.src}`, import.meta.url));
    assert.equal(item.srcSet.length, 3);
    for (const source of item.srcSet) await access(new URL(`../public${source.src}`, import.meta.url));
    if (item.hero) {
      await access(new URL(`../public${item.hero.desktopSrc}`, import.meta.url));
      await access(new URL(`../public${item.hero.mobileSrc}`, import.meta.url));
    }
  }
});

test("ships two public audio-only BGM assets", async () => {
  await access(new URL("../public/audio/senjougahara-tore.m4a", import.meta.url));
  await access(new URL("../public/audio/bokutachi-no-tatakai.m4a", import.meta.url));
});
