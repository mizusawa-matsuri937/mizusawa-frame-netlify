import type { Config } from "@netlify/functions";
import { ensureDatabaseSchema, getDatabase } from "../../db";
import { uploadObjectKeys } from "../../app/lib/media-storage";
import { deleteObjects } from "../../app/lib/object-storage";
import { parseUploadSession, type UploadSessionRow } from "../../app/lib/upload-session";

export default async function cleanupUploads() {
  const database = await getDatabase();
  await ensureDatabaseSchema(database);
  const expired = await database.prepare(`SELECT * FROM upload_sessions
    WHERE state != 'completed' AND expires_at < ? ORDER BY expires_at ASC LIMIT 100`)
    .bind(new Date().toISOString()).all<UploadSessionRow>();
  let removed = 0;
  for (const session of expired.results) {
    try {
      await deleteObjects(uploadObjectKeys(parseUploadSession(session).files));
      await database.prepare("DELETE FROM upload_sessions WHERE id = ? AND state != 'completed'").bind(session.id).run();
      removed += 1;
    } catch (error) {
      console.error(`Unable to clean upload session ${session.id}`, error);
    }
  }
  console.log(`Upload cleanup scanned ${expired.results.length} sessions and removed ${removed}`);
}

export const config: Config = { schedule: "@hourly" };
