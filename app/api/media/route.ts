import { getArchiveUser, getUserKey, isSiteOwner } from "../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../db";
import { verifyWriteRequest } from "../../lib/request-security";
import { buildUploadObjects, createUploadManifest } from "../../lib/object-storage";
import { validateMetadata, validateUploadDescriptors } from "../../lib/media-validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;

  const user = await getArchiveUser();
  if (!user) return Response.json({ error: "请先登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以添加作品" }, { status: 403 });

  try {
    const body = await request.json() as { metadata?: unknown; files?: unknown };
    const metadata = validateMetadata(body.metadata);
    const descriptors = validateUploadDescriptors(body.files, metadata.type);
    const id = crypto.randomUUID();
    const files = buildUploadObjects(id, descriptors);
    const uploads = await createUploadManifest(files);
    const database = await getDatabase();
    await ensureDatabaseSchema(database);
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
    await database.prepare(`INSERT INTO upload_sessions (
      id, created_by, state, metadata, files, expires_at
    ) VALUES (?, ?, 'pending', ?, ?, ?)`).bind(
      id,
      await getUserKey(user),
      JSON.stringify(metadata),
      JSON.stringify(files),
      expiresAt,
    ).run();

    return Response.json({ id, expiresAt, uploads }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "无法创建上传会话";
    return Response.json({ error: message }, { status: 400 });
  }
}
