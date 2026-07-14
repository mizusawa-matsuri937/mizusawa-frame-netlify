import { chatGPTSignInPath, chatGPTSignOutPath, getChatGPTUser, getUserKey, isSiteOwner } from "../chatgpt-auth";
import { media as bundledMedia, type ArchivePayload, type InteractionSummary, type MediaItem } from "../data/media";
import { ensureDatabaseSchema, getD1Optional } from "../../db";
import { archiveAssetsQuery } from "./media-access";
import { ensureSeriesCatalog, fallbackSeries, loadSeriesRows, materializeSeries } from "./series-server";

export type MediaAssetRow = {
  id: string;
  created_by: string;
  type: "photo" | "video";
  status: "draft" | "published";
  title: string;
  date: string;
  album: string;
  place: string;
  longitude: number;
  latitude: number;
  categories: string;
  moods: string;
  object_key: string;
  preview_640_key: string;
  preview_1280_key: string;
  blur_key: string;
  poster_key: string | null;
  mime_type: string;
  original_name: string;
  width: number;
  height: number;
  duration: number | null;
  palette: string;
  exif: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

type AggregateRow = {
  media_id: string;
  average: number | null;
  rating_count: number;
  favorite_count: number;
};

type ViewerReactionRow = {
  media_id: string;
  rating: number | null;
  favorite: number;
};

function jsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function jsonRecord(value: string): Record<string, string> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as Record<string, string> : {};
  } catch {
    return {};
  }
}

export function emptyInteraction(): InteractionSummary {
  return {
    average: null,
    ratingCount: 0,
    favoriteCount: 0,
    viewerRating: null,
    viewerFavorite: false,
  };
}

function assetPath(id: string, kind: string): string {
  return "/api/media/" + encodeURIComponent(id) + "/asset?kind=" + kind;
}

function uploadedMedia(row: MediaAssetRow, interaction: InteractionSummary, editable: boolean): MediaItem {
  const exif = jsonRecord(row.exif);
  return {
    id: row.id,
    type: row.type,
    origin: "upload",
    status: row.status,
    editable,
    title: row.title,
    date: row.date,
    album: row.album,
    place: row.place,
    coordinates: [row.longitude, row.latitude],
    categories: jsonArray(row.categories),
    moods: jsonArray(row.moods),
    src: assetPath(row.id, "original"),
    poster: row.type === "video" ? assetPath(row.id, "poster") : undefined,
    srcSet: [
      { width: 640, src: assetPath(row.id, "preview640") },
      { width: 1280, src: assetPath(row.id, "preview1280") },
    ],
    blur: assetPath(row.id, "blur"),
    width: row.width,
    height: row.height,
    duration: row.duration ?? undefined,
    palette: jsonArray(row.palette),
    exif: {
      camera: exif.camera || (row.type === "video" ? "VIDEO ARCHIVE" : "MIZUSAWA ARCHIVE"),
      lens: exif.lens || "—",
      focalLength: exif.focalLength || "—",
      aperture: exif.aperture || "—",
      shutter: exif.shutter || "—",
      iso: exif.iso || "—",
    },
    interaction,
  };
}

export async function loadArchive(returnTo = "/"): Promise<ArchivePayload> {
  const user = await getChatGPTUser();
  const owner = await isSiteOwner(user);
  const viewerKey = user ? await getUserKey(user) : null;
  const viewer = {
    signedIn: Boolean(user),
    isOwner: owner,
    displayName: user?.displayName ?? null,
    signInPath: chatGPTSignInPath(returnTo),
    signOutPath: chatGPTSignOutPath(returnTo),
  };
  const d1 = await getD1Optional();
  if (!d1) return { items: bundledMedia, series: fallbackSeries(bundledMedia), viewer, databaseAvailable: false };

  try {
    await ensureDatabaseSchema(d1);
    const assets = await d1.prepare(archiveAssetsQuery(owner)).all<MediaAssetRow>();
    const aggregates = await d1.prepare(`SELECT
      media_id,
      AVG(rating) AS average,
      COUNT(rating) AS rating_count,
      SUM(CASE WHEN favorite = 1 THEN 1 ELSE 0 END) AS favorite_count
      FROM media_reactions GROUP BY media_id`).all<AggregateRow>();
    const reactionRows: ViewerReactionRow[] = viewerKey
      ? (await d1.prepare("SELECT media_id, rating, favorite FROM media_reactions WHERE user_key = ?")
        .bind(viewerKey).all<ViewerReactionRow>()).results ?? []
      : [];

    const aggregateRows: AggregateRow[] = aggregates.results ?? [];
    const aggregateMap = new Map<string, AggregateRow>(aggregateRows.map((row: AggregateRow) => [row.media_id, row]));
    const reactionMap = new Map<string, ViewerReactionRow>(reactionRows.map((row: ViewerReactionRow) => [row.media_id, row]));
    const interactionFor = (id: string): InteractionSummary => {
      const aggregate = aggregateMap.get(id);
      const reaction = reactionMap.get(id);
      return {
        average: aggregate?.average == null ? null : Number(Number(aggregate.average).toFixed(1)),
        ratingCount: Number(aggregate?.rating_count ?? 0),
        favoriteCount: Number(aggregate?.favorite_count ?? 0),
        viewerRating: reaction?.rating ?? null,
        viewerFavorite: Boolean(reaction?.favorite),
      };
    };

    const base = bundledMedia.map((item) => ({ ...item, interaction: interactionFor(item.id) }));
    const uploaded = (assets.results ?? []).map((row: MediaAssetRow) => uploadedMedia(row, interactionFor(row.id), owner));
    const items = [...base, ...uploaded];
    await ensureSeriesCatalog(d1, items.map((item) => item.album));
    const series = materializeSeries(await loadSeriesRows(d1, owner), items, owner);
    return { items, series, viewer, databaseAvailable: true };
  } catch (error) {
    console.error("Archive database unavailable", error);
    return { items: bundledMedia, series: fallbackSeries(bundledMedia), viewer, databaseAvailable: false };
  }
}

export async function getInteractionSummary(d1: D1Database, mediaId: string, userKey: string): Promise<InteractionSummary> {
  const aggregate = await d1.prepare(`SELECT
    AVG(rating) AS average,
    COUNT(rating) AS rating_count,
    SUM(CASE WHEN favorite = 1 THEN 1 ELSE 0 END) AS favorite_count
    FROM media_reactions WHERE media_id = ?`).bind(mediaId).first<AggregateRow>();
  const reaction = await d1.prepare(
    "SELECT media_id, rating, favorite FROM media_reactions WHERE media_id = ? AND user_key = ?",
  ).bind(mediaId, userKey).first<ViewerReactionRow>();
  return {
    average: aggregate?.average == null ? null : Number(Number(aggregate.average).toFixed(1)),
    ratingCount: Number(aggregate?.rating_count ?? 0),
    favoriteCount: Number(aggregate?.favorite_count ?? 0),
    viewerRating: reaction?.rating ?? null,
    viewerFavorite: Boolean(reaction?.favorite),
  };
}

export function isBundledMedia(id: string): boolean {
  return bundledMedia.some((item) => item.id === id);
}

export async function isPublishedMedia(d1: D1Database, id: string): Promise<boolean> {
  if (isBundledMedia(id)) return true;
  const published = await d1.prepare("SELECT id FROM media_assets WHERE id = ? AND status = 'published'").bind(id).first();
  return Boolean(published);
}
