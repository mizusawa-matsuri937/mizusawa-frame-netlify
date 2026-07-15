import { getArchiveUser, getUserKey, isSiteOwner } from "../../../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../../../db";
import { uploadObjectKeys } from "../../../../lib/media-storage";
import { deleteObjects } from "../../../../lib/object-storage";
import { verifyWriteRequest } from "../../../../lib/request-security";
import { parseUploadSession, type UploadSessionRow } from "../../../../lib/upload-session";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;

  const user = await getArchiveUser();
  if (!user) return Response.json({ error: "请先登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以取消上传" }, { status: 403 });

  const { id } = await context.params;
  const database = await getDatabase();
  await ensureDatabaseSchema(database);
  const row = await database.prepare(
    "SELECT * FROM upload_sessions WHERE id = ? AND created_by = ?",
  ).bind(id, await getUserKey(user)).first<UploadSessionRow>();
  if (!row) return Response.json({ error: "上传会话不存在" }, { status: 404 });
  if (row.state === "completed") return Response.json({ error: "已完成的上传不能取消" }, { status: 409 });

  const { files } = parseUploadSession(row);
  await deleteObjects(uploadObjectKeys(files));
  await database.prepare(
    "UPDATE upload_sessions SET state = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  ).bind(id).run();
  return new Response(null, { status: 204 });
}
