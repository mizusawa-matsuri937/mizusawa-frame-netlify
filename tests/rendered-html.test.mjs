import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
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
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("ships a valid, private 30-item media catalog", async () => {
  const media = JSON.parse(await readFile(new URL("../app/data/media.generated.json", import.meta.url), "utf8"));
  assert.equal(media.length, 30);
  assert.equal(media.filter((item) => item.type === "photo").length, 22);
  assert.equal(media.filter((item) => item.type === "video").length, 8);
  assert.equal(new Set(media.map((item) => item.id)).size, media.length);

  for (const item of media) {
    assert.equal("source" in item, false, `${item.id} must not expose its source path`);
    assert.equal(item.coordinates.length, 2);
    assert.equal(item.palette.length, 3);
    assert.ok(item.exif.camera);
    await access(new URL(`../public${item.src}`, import.meta.url));
    if (item.type === "video") await access(new URL(`../public${item.poster}`, import.meta.url));
    if (item.type === "photo") {
      assert.equal(item.srcSet.length, 3);
      for (const source of item.srcSet) await access(new URL(`../public${source.src}`, import.meta.url));
    }
  }
});
