import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { after, before, test } from "node:test";

const root = fileURLToPath(new URL("..", import.meta.url));
const nextBin = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const port = 43100 + Math.floor(Math.random() * 700);
let server;

before(async () => {
  server = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: root,
    env: { ...process.env, TURSO_DATABASE_URL: "", TURSO_AUTH_TOKEN: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Next.js exited before becoming ready (${server.exitCode})`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`, { redirect: "manual" });
      if (response.status === 200) return;
    } catch { /* server is still starting */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Next.js did not become ready within 20 seconds");
});

after(() => {
  if (server?.exitCode === null) server.kill("SIGTERM");
});

function render(path = "/") {
  return fetch(`http://127.0.0.1:${port}${path}`, { headers: { accept: "text/html" }, redirect: "manual" });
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
  assert.match(html, />LOGIN</);
  assert.doesNotMatch(html, /signin-with-chatgpt|codex-preview|react-loading-skeleton|Your site is taking shape/i);
  assert.match(html, /ARCHIVE READ-ONLY/);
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

test("uses a protected 307 object-storage redirect for dynamic media", async () => {
  const route = await readFile(new URL("../app/api/media/[id]/asset/route.ts", import.meta.url), "utf8");
  assert.match(route, /status:\s*307/);
  assert.match(route, /createDownloadUrl/);
  assert.match(route, /canReadMediaAsset/);
  assert.doesNotMatch(route, /bucket\.get|parseByteRange/);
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
    "2025-08": 8, "2025-09": 12, "2025-10": 7, "2025-11": 6, "2025-12": 2,
    "2026-01": 3, "2026-02": 1, "2026-03": 32, "2026-05": 1, "2026-07": 4,
  });

  for (const item of media) {
    assert.equal("source" in item, false, `${item.id} must not expose its source path`);
    assert.equal("relativePath" in item, false, `${item.id} must not expose its relative source path`);
    assert.equal(item.coordinates.length, 2);
    assert.equal(item.palette.length, 3);
    assert.ok(item.exif.camera);
    await access(new URL(`../public${item.src}`, import.meta.url));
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
