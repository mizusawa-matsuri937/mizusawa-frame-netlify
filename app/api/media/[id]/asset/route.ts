import { getChatGPTUser, isSiteOwner } from "../../../../chatgpt-auth";
import { ensureDatabaseSchema, getD1, getMediaBucket } from "../../../../../db";
import type { MediaAssetRow } from "../../../../lib/archive-server";
import { canReadMediaAsset } from "../../../../lib/media-access";
import { parseByteRange } from "../../../../lib/media-validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const d1 = await getD1();
  await ensureDatabaseSchema(d1);
  const row = await d1.prepare("SELECT * FROM media_assets WHERE id = ?").bind(id).first<MediaAssetRow>();
  if (!row) return new Response("Not found", { status: 404 });
  if (!canReadMediaAsset(row.status, false)) {
    const user = await getChatGPTUser();
    if (!canReadMediaAsset(row.status, await isSiteOwner(user))) return new Response("Not found", { status: 404 });
  }
  const kind = new URL(request.url).searchParams.get("kind") ?? "original";
  const keys: Record<string, string> = {
    original: row.object_key,
    preview640: row.preview_640_key,
    preview1280: row.preview_1280_key,
    blur: row.blur_key,
    poster: row.poster_key ?? row.preview_1280_key,
  };
  const key = keys[kind];
  if (!key) return new Response("Unknown asset", { status: 400 });
  const bucket = await getMediaBucket();
  const head = await bucket.head(key);
  if (!head) return new Response("Not found", { status: 404 });
  const range = parseByteRange(request.headers.get("range"), head.size);
  if (range === "invalid") {
    return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + head.size } });
  }
  const object = await bucket.get(key, range ? { range } : undefined);
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("ETag", object.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", row.status === "published" ? "public, max-age=31536000, immutable" : "private, no-store");
  headers.set("Content-Type", kind === "original" ? row.mime_type : "image/webp");
  if (range) {
    headers.set("Content-Length", String(range.length));
    headers.set("Content-Range", "bytes " + range.offset + "-" + (range.offset + range.length - 1) + "/" + head.size);
  } else {
    headers.set("Content-Length", String(head.size));
  }
  return new Response(object.body, { status: range ? 206 : 200, headers });
}
