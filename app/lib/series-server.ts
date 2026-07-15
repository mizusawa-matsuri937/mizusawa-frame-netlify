import { BUILT_IN_SERIES, defaultSeriesSlug, stableSeriesToken } from "../data/series.ts";
import type { MediaItem, SeriesItem } from "../data/media";
import type { SqlDatabase } from "../../db";

export type SeriesRow = {
  id: string;
  album_key: string;
  slug: string;
  title: string;
  description: string;
  cover_media_id: string | null;
  sort_order: number;
  status: "draft" | "published";
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export async function ensureSeriesCatalog(database: SqlDatabase, albumKeys: string[]): Promise<void> {
  const uniqueKeys = Array.from(new Set([
    ...BUILT_IN_SERIES.map((series) => series.albumKey),
    ...albumKeys.filter(Boolean),
  ]));
  const statements = uniqueKeys.map((albumKey, index) => {
    const builtIn = BUILT_IN_SERIES.find((series) => series.albumKey === albumKey);
    const id = builtIn?.id ?? `series-legacy-${stableSeriesToken(albumKey)}`;
    return database.prepare(`INSERT INTO media_series (
      id, album_key, slug, title, description, cover_media_id, sort_order, status, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', NULL)
    ON CONFLICT (album_key) DO NOTHING`).bind(
      id,
      albumKey,
      builtIn?.slug ?? defaultSeriesSlug(albumKey),
      builtIn?.title ?? albumKey,
      builtIn?.description ?? "",
      builtIn?.coverMediaId ?? null,
      builtIn?.sortOrder ?? 1000 + index,
    );
  });
  if (statements.length) await database.batch(statements);
}

export async function loadSeriesRows(database: SqlDatabase, owner: boolean): Promise<SeriesRow[]> {
  const query = owner
    ? "SELECT * FROM media_series ORDER BY sort_order ASC, created_at ASC"
    : "SELECT * FROM media_series WHERE status = 'published' ORDER BY sort_order ASC, created_at ASC";
  return (await database.prepare(query).all<SeriesRow>()).results ?? [];
}

export function materializeSeries(rows: SeriesRow[], items: MediaItem[], owner: boolean): SeriesItem[] {
  return rows.map((row) => {
    const seriesItems = items.filter((item) => item.album === row.album_key && (owner || item.status === "published"));
    const dates = seriesItems.map((item) => item.date).sort();
    const selectedCover = row.cover_media_id && seriesItems.some((item) => item.id === row.cover_media_id)
      ? row.cover_media_id
      : seriesItems[0]?.id ?? null;
    return {
      id: row.id,
      albumKey: row.album_key,
      slug: row.slug,
      title: row.title,
      description: row.description,
      coverMediaId: selectedCover,
      sortOrder: row.sort_order,
      status: row.status,
      mediaCount: seriesItems.length,
      dateStart: dates[0] ?? null,
      dateEnd: dates.at(-1) ?? null,
    };
  }).filter((series) => owner || series.mediaCount > 0);
}

export function fallbackSeries(items: MediaItem[]): SeriesItem[] {
  const rows: SeriesRow[] = BUILT_IN_SERIES.map((series) => ({
    id: series.id,
    album_key: series.albumKey,
    slug: series.slug,
    title: series.title,
    description: series.description,
    cover_media_id: series.coverMediaId,
    sort_order: series.sortOrder,
    status: "published",
    created_by: null,
    created_at: "",
    updated_at: "",
  }));
  return materializeSeries(rows, items, false);
}
