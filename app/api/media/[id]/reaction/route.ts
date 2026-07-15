import { getArchiveUser, getUserKey } from "../../../../auth";
import { ensureDatabaseSchema, getDatabase } from "../../../../../db";
import { getInteractionSummary, isPublishedMedia } from "../../../../lib/archive-server";
import { normalizeReactionInput } from "../../../../lib/media-validation";
import { verifyWriteRequest } from "../../../../lib/request-security";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const originError = verifyWriteRequest(request);
  if (originError) return originError;
  const user = await getArchiveUser();
  if (!user) return Response.json({ error: "请先登录" }, { status: 401 });
  try {
    const { id } = await context.params;
    const database = await getDatabase();
    await ensureDatabaseSchema(database);
    if (!(await isPublishedMedia(database, id))) return Response.json({ error: "作品不存在或尚未发布" }, { status: 404 });
    const userKey = await getUserKey(user);
    const current = await database.prepare(
      "SELECT rating, favorite FROM media_reactions WHERE media_id = ? AND user_key = ?",
    ).bind(id, userKey).first<{ rating: number | null; favorite: number }>();
    const body = await request.json() as { rating?: number | null; favorite?: boolean };
    const { rating, favorite } = normalizeReactionInput(body, { rating: current?.rating ?? null, favorite: Boolean(current?.favorite) });
    if (rating === null && !favorite) {
      await database.prepare("DELETE FROM media_reactions WHERE media_id = ? AND user_key = ?").bind(id, userKey).run();
    } else {
      await database.prepare(`INSERT INTO media_reactions (media_id, user_key, rating, favorite)
        VALUES (?, ?, ?, ?)
        ON CONFLICT (media_id, user_key) DO UPDATE SET
          rating = excluded.rating, favorite = excluded.favorite, updated_at = CURRENT_TIMESTAMP`)
        .bind(id, userKey, rating, favorite ? 1 : 0).run();
    }
    return Response.json({ interaction: await getInteractionSummary(database, id, userKey) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "保存互动失败" }, { status: 500 });
  }
}
