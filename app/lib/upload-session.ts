import type { MediaMetadataInput } from "./media-validation.ts";
import type { UploadObjects } from "./media-storage.ts";

export type UploadSessionRow = {
  id: string;
  created_by: string;
  state: "pending" | "completed" | "cancelled";
  metadata: string;
  files: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export function parseUploadSession(row: UploadSessionRow): { metadata: MediaMetadataInput; files: UploadObjects } {
  return {
    metadata: JSON.parse(row.metadata) as MediaMetadataInput,
    files: JSON.parse(row.files) as UploadObjects,
  };
}

export function uploadSessionExpired(row: UploadSessionRow, now = Date.now()): boolean {
  return Date.parse(row.expires_at) <= now;
}
