import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const mediaSeries = sqliteTable("media_series", {
  id: text("id").primaryKey(),
  albumKey: text("album_key").notNull(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  coverMediaId: text("cover_media_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
  createdBy: text("created_by"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("media_series_album_key_idx").on(table.albumKey),
  uniqueIndex("media_series_slug_idx").on(table.slug),
  index("media_series_status_sort_idx").on(table.status, table.sortOrder),
  check("media_series_status_check", sql`${table.status} in ('draft', 'published')`),
]);

export const mediaAssets = sqliteTable("media_assets", {
  id: text("id").primaryKey(),
  createdBy: text("created_by").notNull(),
  type: text("type", { enum: ["photo", "video"] }).notNull(),
  status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
  title: text("title").notNull(),
  date: text("date").notNull(),
  album: text("album").notNull().default("新作"),
  place: text("place").notNull(),
  longitude: real("longitude").notNull(),
  latitude: real("latitude").notNull(),
  categories: text("categories", { mode: "json" }).$type<string[]>().notNull(),
  moods: text("moods", { mode: "json" }).$type<string[]>().notNull(),
  objectKey: text("object_key").notNull(),
  preview640Key: text("preview_640_key").notNull(),
  preview1280Key: text("preview_1280_key").notNull(),
  blurKey: text("blur_key").notNull(),
  posterKey: text("poster_key"),
  mimeType: text("mime_type").notNull(),
  originalName: text("original_name").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  duration: real("duration"),
  palette: text("palette", { mode: "json" }).$type<string[]>().notNull(),
  exif: text("exif", { mode: "json" }).$type<Record<string, string>>().notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  publishedAt: text("published_at"),
}, (table) => [
  index("media_assets_status_date_idx").on(table.status, table.date),
  uniqueIndex("media_assets_object_key_idx").on(table.objectKey),
  check("media_assets_type_check", sql`${table.type} in ('photo', 'video')`),
  check("media_assets_status_check", sql`${table.status} in ('draft', 'published')`),
]);

export const mediaReactions = sqliteTable("media_reactions", {
  mediaId: text("media_id").notNull(),
  userKey: text("user_key").notNull(),
  rating: integer("rating"),
  favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  primaryKey({ columns: [table.mediaId, table.userKey] }),
  index("media_reactions_media_idx").on(table.mediaId),
  index("media_reactions_user_favorite_idx").on(table.userKey, table.favorite),
  check("media_reactions_rating_check", sql`${table.rating} is null or (${table.rating} >= 1 and ${table.rating} <= 5)`),
]);

export const uploadSessions = sqliteTable("upload_sessions", {
  id: text("id").primaryKey(),
  createdBy: text("created_by").notNull(),
  state: text("state", { enum: ["pending", "completed", "cancelled"] }).notNull().default("pending"),
  metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  files: text("files", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  expiresAt: text("expires_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("upload_sessions_expiry_idx").on(table.state, table.expiresAt),
  index("upload_sessions_owner_idx").on(table.createdBy, table.createdAt),
  check("upload_sessions_state_check", sql`${table.state} in ('pending', 'completed', 'cancelled')`),
]);

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type NewMediaAsset = typeof mediaAssets.$inferInsert;
export type MediaSeries = typeof mediaSeries.$inferSelect;
export type UploadSession = typeof uploadSessions.$inferSelect;
