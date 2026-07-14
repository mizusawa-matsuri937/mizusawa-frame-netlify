import { getArchiveUser, isSiteOwner } from "../../../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../../../db";
import type { MediaAssetRow } from "../../../../lib/archive-server";
import { canReadMediaAsset } from "../../../../lib/media-access";
import { createDownloadUrl } from "../../../../lib/object-storage";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const database = await getDatabase();
  await ensureDatabaseSchema(database);
  const row = await database.prepare("SELECT * FROM media_assets WHERE id = ?").bind(id).first<MediaAssetRow>();
  if (!row) return new Response("Not found", { status: 404 });
  if (!canReadMediaAsset(row.status, false)) {
    const user = await getArchiveUser();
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

  try {
    return new Response(null, {
      status: 307,
      headers: {
        Location: await createDownloadUrl(key),
        "Cache-Control": row.status === "published" ? "private, max-age=240" : "private, no-store",
        Vary: "Cookie",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
