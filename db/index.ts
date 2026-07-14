import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

type RuntimeBindings = {
  DB?: D1Database;
  MEDIA?: R2Bucket;
};

async function bindings(): Promise<RuntimeBindings> {
  try {
    const runtime = await import("cloudflare:workers");
    return runtime.env as unknown as RuntimeBindings;
  } catch {
    return {};
  }
}

export async function getDb() {
  const d1 = (await bindings()).DB;
  if (!d1) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return drizzle(d1, { schema });
}

export async function getD1(): Promise<D1Database> {
  const d1 = (await bindings()).DB;
  if (!d1) throw new Error("Cloudflare D1 binding `DB` is unavailable.");
  return d1;
}

export async function getD1Optional(): Promise<D1Database | null> {
  return (await bindings()).DB ?? null;
}

export async function getMediaBucket(): Promise<R2Bucket> {
  const bucket = (await bindings()).MEDIA;
  if (!bucket) throw new Error("Cloudflare R2 binding `MEDIA` is unavailable.");
  return bucket;
}

let schemaReady: Promise<void> | null = null;

export function ensureDatabaseSchema(d1: D1Database): Promise<void> {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    await d1.batch([
      d1.prepare(`CREATE TABLE IF NOT EXISTS media_assets (
        id TEXT PRIMARY KEY NOT NULL,
        created_by TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type in ('photo', 'video')),
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status in ('draft', 'published')),
        title TEXT NOT NULL,
        date TEXT NOT NULL,
        album TEXT NOT NULL DEFAULT '新作',
        place TEXT NOT NULL,
        longitude REAL NOT NULL,
        latitude REAL NOT NULL,
        categories TEXT NOT NULL,
        moods TEXT NOT NULL,
        object_key TEXT NOT NULL,
        preview_640_key TEXT NOT NULL,
        preview_1280_key TEXT NOT NULL,
        blur_key TEXT NOT NULL,
        poster_key TEXT,
        mime_type TEXT NOT NULL,
        original_name TEXT NOT NULL,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        duration REAL,
        palette TEXT NOT NULL,
        exif TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        published_at TEXT
      )`),
      d1.prepare("CREATE INDEX IF NOT EXISTS media_assets_status_date_idx ON media_assets (status, date)"),
      d1.prepare("CREATE UNIQUE INDEX IF NOT EXISTS media_assets_object_key_idx ON media_assets (object_key)"),
      d1.prepare(`CREATE TABLE IF NOT EXISTS media_reactions (
        media_id TEXT NOT NULL,
        user_key TEXT NOT NULL,
        rating INTEGER CHECK (rating is null or (rating >= 1 and rating <= 5)),
        favorite INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (media_id, user_key)
      )`),
      d1.prepare("CREATE INDEX IF NOT EXISTS media_reactions_media_idx ON media_reactions (media_id)"),
      d1.prepare("CREATE INDEX IF NOT EXISTS media_reactions_user_favorite_idx ON media_reactions (user_key, favorite)"),
      d1.prepare(`CREATE TABLE IF NOT EXISTS media_series (
        id TEXT PRIMARY KEY NOT NULL,
        album_key TEXT NOT NULL,
        slug TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        cover_media_id TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status in ('draft', 'published')),
        created_by TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`),
      d1.prepare("CREATE UNIQUE INDEX IF NOT EXISTS media_series_album_key_idx ON media_series (album_key)"),
      d1.prepare("CREATE UNIQUE INDEX IF NOT EXISTS media_series_slug_idx ON media_series (slug)"),
      d1.prepare("CREATE INDEX IF NOT EXISTS media_series_status_sort_idx ON media_series (status, sort_order)"),
    ]);
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}
