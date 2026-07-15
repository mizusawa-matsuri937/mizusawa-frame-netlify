import { getArchiveUser, isSiteOwner } from "../../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../../db";
import { isPublishedMedia } from "../../../lib/archive-server";
import type { SeriesRow } from "../../../lib/series-server";
import { validateSeriesInput } from "../../../lib/series-validation";
import { verifyWriteRequest } from "../../../lib/request-security";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;
  const user = await getArchiveUser();
  if (!user) return Response.json({ error: "请先登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以编辑系列" }, { status: 403 });
  try {
    const { id } = await context.params;
    const database = await getDatabase();
    await ensureDatabaseSchema(database);
    const row = await database.prepare("SELECT * FROM media_series WHERE id = ?").bind(id).first<SeriesRow>();
    if (!row) return Response.json({ error: "系列不存在" }, { status: 404 });
    const input = validateSeriesInput(await request.json(), {
      title: row.title,
      slug: row.slug,
      description: row.description,
      coverMediaId: row.cover_media_id,
      sortOrder: row.sort_order,
      status: row.status,
    });
    if (row.status === "published" && input.slug !== row.slug) {
      return Response.json({ error: "已公开系列的链接不能修改" }, { status: 400 });
    }
    if (input.coverMediaId && !(await isPublishedMedia(database, input.coverMediaId))) {
      return Response.json({ error: "系列封面必须使用已发布作品" }, { status: 400 });
    }
    await database.prepare(`UPDATE media_series SET
      slug = ?, title = ?, description = ?, cover_media_id = ?, sort_order = ?, status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`).bind(
      input.slug,
      input.title,
      input.description,
      input.coverMediaId,
      input.sortOrder,
      input.status,
      id,
    ).run();
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "保存系列失败";
    const friendly = /UNIQUE constraint failed.*slug/i.test(message) ? "这个系列链接已被使用" : message;
    return Response.json({ error: friendly }, { status: 400 });
  }
}
