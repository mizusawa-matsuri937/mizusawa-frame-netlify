import { getChatGPTUser, getUserKey } from "../../../../chatgpt-auth";
import { ensureDatabaseSchema, getD1 } from "../../../../../db";
import { getInteractionSummary, isBundledMedia } from "../../../../lib/archive-server";
import { normalizeReactionInput } from "../../../../lib/media-validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "请先使用 ChatGPT 登录" }, { status: 401 });
  try {
    const { id } = await context.params;
    const d1 = await getD1();
    await ensureDatabaseSchema(d1);
    if (!isBundledMedia(id)) {
      const published = await d1.prepare("SELECT id FROM media_assets WHERE id = ? AND status = 'published'").bind(id).first();
      if (!published) return Response.json({ error: "作品不存在或尚未发布" }, { status: 404 });
    }
    const userKey = await getUserKey(user);
    const current = await d1.prepare(
      "SELECT rating, favorite FROM media_reactions WHERE media_id = ? AND user_key = ?",
    ).bind(id, userKey).first<{ rating: number | null; favorite: number }>();
    const body = await request.json() as { rating?: number | null; favorite?: boolean };
    const { rating, favorite } = normalizeReactionInput(body, { rating: current?.rating ?? null, favorite: Boolean(current?.favorite) });
    if (rating === null && !favorite) {
      await d1.prepare("DELETE FROM media_reactions WHERE media_id = ? AND user_key = ?").bind(id, userKey).run();
    } else {
      await d1.prepare(`INSERT INTO media_reactions (media_id, user_key, rating, favorite)
        VALUES (?, ?, ?, ?)
        ON CONFLICT (media_id, user_key) DO UPDATE SET
          rating = excluded.rating, favorite = excluded.favorite, updated_at = CURRENT_TIMESTAMP`)
        .bind(id, userKey, rating, favorite ? 1 : 0).run();
    }
    return Response.json({ interaction: await getInteractionSummary(d1, id, userKey) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "保存互动失败" }, { status: 500 });
  }
}
