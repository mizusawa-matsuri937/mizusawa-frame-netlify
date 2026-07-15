import { createClient as createWebClient, type Client, type InValue, type ResultSet } from "@libsql/client/web";
import { drizzle } from "drizzle-orm/libsql";
import { runtimeEnv } from "../app/lib/runtime-env.ts";
import * as schema from "./schema.ts";

export type SqlResult<T> = { results: T[] };

export interface SqlStatement {
  bind(...values: InValue[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<SqlResult<T>>;
  run(): Promise<ResultSet>;
}

export interface SqlDatabase {
  prepare(sql: string): SqlStatement;
  batch(statements: SqlStatement[]): Promise<ResultSet[]>;
}

class LibsqlStatement implements SqlStatement {
  private readonly client: Client;
  readonly sql: string;
  readonly args: InValue[];

  constructor(
    client: Client,
    sql: string,
    args: InValue[] = [],
  ) {
    this.client = client;
    this.sql = sql;
    this.args = args;
  }

  bind(...values: InValue[]): SqlStatement {
    return new LibsqlStatement(this.client, this.sql, values);
  }

  async first<T>(): Promise<T | null> {
    const result = await this.run();
    return (result.rows[0] as T | undefined) ?? null;
  }

  async all<T>(): Promise<SqlResult<T>> {
    const result = await this.run();
    return { results: result.rows as unknown as T[] };
  }

  run(): Promise<ResultSet> {
    return this.client.execute({ sql: this.sql, args: this.args });
  }
}

class LibsqlDatabase implements SqlDatabase {
  readonly client: Client;

  constructor(client: Client) {
    this.client = client;
  }

  prepare(sql: string): SqlStatement {
    return new LibsqlStatement(this.client, sql);
  }

  batch(statements: SqlStatement[]): Promise<ResultSet[]> {
    const entries = statements.map((statement) => {
      if (!(statement instanceof LibsqlStatement)) throw new Error("Unsupported SQL statement implementation");
      return { sql: statement.sql, args: statement.args };
    });
    return this.client.batch(entries, "write");
  }
}

let cached: { key: string; database: LibsqlDatabase } | null = null;
let schemaReady: Promise<void> | null = null;
let createDatabaseClient: typeof createWebClient = createWebClient;

export function setDatabaseClientFactoryForTests(factory: typeof createWebClient): void {
  cached?.database.client.close();
  cached = null;
  schemaReady = null;
  createDatabaseClient = factory;
}

function databaseConfig(): { url: string; authToken?: string } | null {
  const url = runtimeEnv("TURSO_DATABASE_URL")?.trim();
  if (!url) return null;
  const authToken = runtimeEnv("TURSO_AUTH_TOKEN")?.trim();
  return { url, ...(authToken ? { authToken } : {}) };
}

function databaseFor(config: { url: string; authToken?: string }): LibsqlDatabase {
  const key = `${config.url}\u0000${config.authToken ?? ""}`;
  if (cached?.key === key) return cached.database;
  cached?.database.client.close();
  cached = {
    key,
    database: new LibsqlDatabase(createDatabaseClient({ ...config, intMode: "number" })),
  };
  schemaReady = null;
  return cached.database;
}

export async function getDatabase(): Promise<SqlDatabase> {
  const config = databaseConfig();
  if (!config) throw new Error("Turso is not configured. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.");
  return databaseFor(config);
}

export async function getDatabaseOptional(): Promise<SqlDatabase | null> {
  const config = databaseConfig();
  return config ? databaseFor(config) : null;
}

export async function getDb() {
  const config = databaseConfig();
  if (!config) throw new Error("Turso is not configured. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.");
  return drizzle(databaseFor(config).client, { schema });
}

export function ensureDatabaseSchema(database: SqlDatabase): Promise<void> {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    await database.batch([
      database.prepare(`CREATE TABLE IF NOT EXISTS media_assets (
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
      database.prepare("CREATE INDEX IF NOT EXISTS media_assets_status_date_idx ON media_assets (status, date)"),
      database.prepare("CREATE UNIQUE INDEX IF NOT EXISTS media_assets_object_key_idx ON media_assets (object_key)"),
      database.prepare(`CREATE TABLE IF NOT EXISTS media_reactions (
        media_id TEXT NOT NULL,
        user_key TEXT NOT NULL,
        rating INTEGER CHECK (rating is null or (rating >= 1 and rating <= 5)),
        favorite INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (media_id, user_key)
      )`),
      database.prepare("CREATE INDEX IF NOT EXISTS media_reactions_media_idx ON media_reactions (media_id)"),
      database.prepare("CREATE INDEX IF NOT EXISTS media_reactions_user_favorite_idx ON media_reactions (user_key, favorite)"),
      database.prepare(`CREATE TABLE IF NOT EXISTS media_series (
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
      database.prepare("CREATE UNIQUE INDEX IF NOT EXISTS media_series_album_key_idx ON media_series (album_key)"),
      database.prepare("CREATE UNIQUE INDEX IF NOT EXISTS media_series_slug_idx ON media_series (slug)"),
      database.prepare("CREATE INDEX IF NOT EXISTS media_series_status_sort_idx ON media_series (status, sort_order)"),
      database.prepare(`CREATE TABLE IF NOT EXISTS upload_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        created_by TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT 'pending' CHECK (state in ('pending', 'completed', 'cancelled')),
        metadata TEXT NOT NULL,
        files TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`),
      database.prepare("CREATE INDEX IF NOT EXISTS upload_sessions_expiry_idx ON upload_sessions (state, expires_at)"),
      database.prepare("CREATE INDEX IF NOT EXISTS upload_sessions_owner_idx ON upload_sessions (created_by, created_at)"),
    ]);
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}
