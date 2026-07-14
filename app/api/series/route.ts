import { getArchiveUser, getUserKey, isSiteOwner } from "../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../db";
import { isPublishedMedia } from "../../lib/archive-server";
import { validateSeriesInput } from "../../lib/series-validation";
import { verifyWriteRequest } from "../../lib/request-security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;
  const user = await getArchiveUser();
  if (!user) return Response.json({ error: "请先登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以创建系列" }, { status: 403 });
  try {
    const input = validateSeriesInput(await request.json());
    const database = await getDatabase();
    await ensureDatabaseSchema(database);
    if (input.coverMediaId && !(await isPublishedMedia(database, input.coverMediaId))) {
      return Response.json({ error: "系列封面必须使用已发布作品" }, { status: 400 });
    }
    const id = crypto.randomUUID();
    const albumKey = `series:${id}`;
    await database.prepare(`INSERT INTO media_series (
      id, album_key, slug, title, description, cover_media_id, sort_order, status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
      id,
      albumKey,
      input.slug,
      input.title,
      input.description,
      input.coverMediaId,
      input.sortOrder,
      input.status,
      await getUserKey(user),
    ).run();
    return Response.json({ id, albumKey }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "创建系列失败";
    const friendly = /UNIQUE constraint failed.*slug/i.test(message) ? "这个系列链接已被使用" : message;
    return Response.json({ error: friendly }, { status: 400 });
  }
}
