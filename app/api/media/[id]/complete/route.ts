import { getArchiveUser, getUserKey, isSiteOwner } from "../../../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../../../db";
import { storedKeysFromUpload, uploadObjectKeys } from "../../../../lib/media-storage";
import { deleteObjects, inspectObject } from "../../../../lib/object-storage";
import { verifyWriteRequest } from "../../../../lib/request-security";
import { parseUploadSession, uploadSessionExpired, type UploadSessionRow } from "../../../../lib/upload-session";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;

  const user = await getArchiveUser();
  if (!user) return Response.json({ error: "请先登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以完成上传" }, { status: 403 });

  const { id } = await context.params;
  const database = await getDatabase();
  await ensureDatabaseSchema(database);
  const ownerKey = await getUserKey(user);
  const row = await database.prepare(
    "SELECT * FROM upload_sessions WHERE id = ? AND created_by = ?",
  ).bind(id, ownerKey).first<UploadSessionRow>();
  if (!row) return Response.json({ error: "上传会话不存在" }, { status: 404 });
  if (row.state !== "pending") return Response.json({ error: "上传会话已经结束" }, { status: 409 });

  const { metadata, files } = parseUploadSession(row);
  const keys = uploadObjectKeys(files);
  const cancel = async () => {
    try { await deleteObjects(keys); } catch { /* scheduled cleanup retries failed deletions */ }
    await database.prepare(
      "UPDATE upload_sessions SET state = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    ).bind(id).run();
  };

  if (uploadSessionExpired(row)) {
    await cancel();
    return Response.json({ error: "上传会话已过期，请重新选择文件" }, { status: 410 });
  }

  try {
    const inspected = await Promise.all(Object.values(files).map(async (file) => ({
      file,
      object: await inspectObject(file.key),
    })));
    const mismatch = inspected.find(({ file, object }) => file.size !== object.size || file.type !== object.type);
    if (mismatch) {
      await cancel();
      return Response.json({ error: "上传文件的类型或大小与会话清单不一致" }, { status: 400 });
    }

    const stored = storedKeysFromUpload(files, metadata.type === "video");
    await database.batch([
      database.prepare(`INSERT INTO media_assets (
        id, created_by, type, status, title, date, album, place, longitude, latitude,
        categories, moods, object_key, preview_640_key, preview_1280_key, blur_key,
        poster_key, mime_type, original_name, width, height, duration, palette, exif
      ) VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
        id, ownerKey, metadata.type, metadata.title, metadata.date, metadata.album, metadata.place,
        metadata.longitude, metadata.latitude, JSON.stringify(metadata.categories), JSON.stringify(metadata.moods),
        stored.object_key, stored.preview_640_key, stored.preview_1280_key, stored.blur_key, stored.poster_key ?? null,
        files.original.type, metadata.originalName, metadata.width, metadata.height, metadata.duration ?? null,
        JSON.stringify(metadata.palette), JSON.stringify(metadata.exif),
      ),
      database.prepare(
        "UPDATE upload_sessions SET state = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND state = 'pending'",
      ).bind(id),
    ]);
    return Response.json({ id, status: "draft" }, { status: 201 });
  } catch (error) {
    await cancel();
    const message = error instanceof Error ? error.message : "无法完成上传";
    return Response.json({ error: message }, { status: 400 });
  }
}
