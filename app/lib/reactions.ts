import type { InteractionSummary } from "../data/media";

export function optimisticInteraction(current: InteractionSummary, patch: { rating?: number | null; favorite?: boolean }): InteractionSummary {
  let sum = (current.average ?? 0) * current.ratingCount;
  let ratingCount = current.ratingCount;
  let viewerRating = current.viewerRating;
  if (patch.rating !== undefined && patch.rating !== current.viewerRating) {
    if (current.viewerRating !== null) { sum -= current.viewerRating; ratingCount -= 1; }
    if (patch.rating !== null) { sum += patch.rating; ratingCount += 1; }
    viewerRating = patch.rating;
  }
  let favoriteCount = current.favoriteCount;
  let viewerFavorite = current.viewerFavorite;
  if (patch.favorite !== undefined && patch.favorite !== current.viewerFavorite) {
    favoriteCount = Math.max(0, favoriteCount + (patch.favorite ? 1 : -1));
    viewerFavorite = patch.favorite;
  }
  return {
    average: ratingCount ? Number((sum / ratingCount).toFixed(1)) : null,
    ratingCount,
    favoriteCount,
    viewerRating,
    viewerFavorite,
  };
}
