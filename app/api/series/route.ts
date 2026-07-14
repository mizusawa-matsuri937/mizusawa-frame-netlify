import { getChatGPTUser, getUserKey, isSiteOwner } from "../../chatgpt-auth";
import { ensureDatabaseSchema, getD1 } from "../../../db";
import { isPublishedMedia } from "../../lib/archive-server";
import { validateSeriesInput } from "../../lib/series-validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "请先使用 ChatGPT 登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以创建系列" }, { status: 403 });
  try {
    const input = validateSeriesInput(await request.json());
    const d1 = await getD1();
    await ensureDatabaseSchema(d1);
    if (input.coverMediaId && !(await isPublishedMedia(d1, input.coverMediaId))) {
      return Response.json({ error: "系列封面必须使用已发布作品" }, { status: 400 });
    }
    const id = crypto.randomUUID();
    const albumKey = `series:${id}`;
    await d1.prepare(`INSERT INTO media_series (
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
