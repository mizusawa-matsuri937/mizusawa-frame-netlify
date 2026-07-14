import { getArchiveUser, isSiteOwner } from "../../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../../db";
import type { MediaAssetRow } from "../../../lib/archive-server";
import { mediaObjectKeys } from "../../../lib/media-storage";
import { validateMetadata } from "../../../lib/media-validation";
import { deleteObjects } from "../../../lib/object-storage";
import { verifyWriteRequest } from "../../../lib/request-security";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

async function ownerGuard() {
  const user = await getArchiveUser();
  if (!user) return { error: Response.json({ error: "请先登录" }, { status: 401 }) };
  if (!(await isSiteOwner(user))) return { error: Response.json({ error: "只有站主可以管理作品" }, { status: 403 }) };
  return { user };
}

function metadataFromRow(row: MediaAssetRow) {
  return {
    type: row.type,
    title: row.title,
    date: row.date,
    album: row.album,
    place: row.place,
    longitude: row.longitude,
    latitude: row.latitude,
    categories: JSON.parse(row.categories),
    moods: JSON.parse(row.moods),
    width: row.width,
    height: row.height,
    duration: row.duration ?? undefined,
    palette: JSON.parse(row.palette),
    exif: JSON.parse(row.exif),
    originalName: row.original_name,
  };
}

export async function PATCH(request: Request, context: RouteContext) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;
  const guard = await ownerGuard();
  if (guard.error) return guard.error;
  try {
    const { id } = await context.params;
    const database = await getDatabase();
    await ensureDatabaseSchema(database);
    const row = await database.prepare("SELECT * FROM media_assets WHERE id = ?").bind(id).first<MediaAssetRow>();
    if (!row) return Response.json({ error: "作品不存在或属于只读档案" }, { status: 404 });
    const body = await request.json() as Record<string, unknown>;
    const metadata = validateMetadata({ ...metadataFromRow(row), ...(body.metadata as object ?? {}) });
    const status = body.status === "published" || body.status === "draft" ? body.status : row.status;
    await database.prepare(`UPDATE media_assets SET
      title = ?, date = ?, album = ?, place = ?, longitude = ?, latitude = ?,
      categories = ?, moods = ?, palette = ?, exif = ?, status = ?,
      updated_at = CURRENT_TIMESTAMP,
      published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, CURRENT_TIMESTAMP) ELSE NULL END
      WHERE id = ?`)
      .bind(
        metadata.title, metadata.date, metadata.album, metadata.place, metadata.longitude, metadata.latitude,
        JSON.stringify(metadata.categories), JSON.stringify(metadata.moods), JSON.stringify(metadata.palette),
        JSON.stringify(metadata.exif), status, status, id,
      ).run();
    return Response.json({ id, status });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "更新失败" }, { status: 400 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;
  const guard = await ownerGuard();
  if (guard.error) return guard.error;
  try {
    const { id } = await context.params;
    const database = await getDatabase();
    await ensureDatabaseSchema(database);
    const row = await database.prepare("SELECT * FROM media_assets WHERE id = ?").bind(id).first<MediaAssetRow>();
    if (!row) return Response.json({ error: "作品不存在或属于只读档案" }, { status: 404 });
    await database.batch([
      database.prepare("DELETE FROM media_reactions WHERE media_id = ?").bind(id),
      database.prepare("DELETE FROM media_assets WHERE id = ?").bind(id),
    ]);
    await deleteObjects(mediaObjectKeys(row));
    return new Response(null, { status: 204 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "删除失败" }, { status: 500 });
  }
}
