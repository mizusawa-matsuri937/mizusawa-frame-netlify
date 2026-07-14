import { getChatGPTUser, getUserKey, isSiteOwner } from "../../chatgpt-auth";
import { ensureDatabaseSchema, getD1, getMediaBucket } from "../../../db";
import { rollbackUploadedObjects } from "../../lib/media-storage";
import { validateMetadata, validateOriginalFile } from "../../lib/media-validation";

export const dynamic = "force-dynamic";

function extension(type: string): string {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
    "video/mp4": "mp4",
    "video/webm": "webm",
  };
  return extensions[type] ?? "bin";
}

function requiredFile(form: FormData, name: string): File {
  const value = form.get(name);
  if (!(value instanceof File)) throw new Error("缺少上传文件：" + name);
  return value;
}

function validatePreview(file: File, name: string, maximum: number) {
  if (file.type !== "image/webp") throw new Error(name + " 必须是 WebP");
  if (file.size <= 0 || file.size > maximum) throw new Error(name + " 文件过大");
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "请先使用 ChatGPT 登录" }, { status: 401 });
  if (!(await isSiteOwner(user))) return Response.json({ error: "只有站主可以添加作品" }, { status: 403 });

  const uploadedKeys: string[] = [];
  let bucket: Awaited<ReturnType<typeof getMediaBucket>> | null = null;
  try {
    const form = await request.formData();
    const metadataValue = form.get("metadata");
    if (typeof metadataValue !== "string") throw new Error("缺少作品资料");
    const metadata = validateMetadata(JSON.parse(metadataValue));
    const original = requiredFile(form, "original");
    const preview640 = requiredFile(form, "preview640");
    const preview1280 = requiredFile(form, "preview1280");
    const blur = requiredFile(form, "blur");
    validateOriginalFile(original, metadata.type);
    validatePreview(preview640, "640 预览图", 2 * 1024 * 1024);
    validatePreview(preview1280, "1280 预览图", 4 * 1024 * 1024);
    validatePreview(blur, "模糊占位图", 128 * 1024);

    const d1 = await getD1();
    bucket = await getMediaBucket();
    await ensureDatabaseSchema(d1);
    const id = crypto.randomUUID();
    const base = "media/" + id + "/";
    const objectKey = base + "original." + extension(original.type);
    const preview640Key = base + "preview-640.webp";
    const preview1280Key = base + "preview-1280.webp";
    const blurKey = base + "blur.webp";
    const entries: Array<[string, File]> = [
      [objectKey, original],
      [preview640Key, preview640],
      [preview1280Key, preview1280],
      [blurKey, blur],
    ];
    for (const [key, file] of entries) {
      await bucket.put(key, file.stream(), {
        httpMetadata: { contentType: file.type },
        customMetadata: { mediaId: id },
      });
      uploadedKeys.push(key);
    }

    const userKey = await getUserKey(user);
    await d1.prepare(`INSERT INTO media_assets (
      id, created_by, type, status, title, date, album, place, longitude, latitude,
      categories, moods, object_key, preview_640_key, preview_1280_key, blur_key,
      poster_key, mime_type, original_name, width, height, duration, palette, exif
    ) VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        id, userKey, metadata.type, metadata.title, metadata.date, metadata.album, metadata.place,
        metadata.longitude, metadata.latitude, JSON.stringify(metadata.categories), JSON.stringify(metadata.moods),
        objectKey, preview640Key, preview1280Key, blurKey,
        metadata.type === "video" ? preview1280Key : null,
        original.type, metadata.originalName, metadata.width, metadata.height, metadata.duration ?? null,
        JSON.stringify(metadata.palette), JSON.stringify(metadata.exif),
      ).run();

    return Response.json({ id, status: "draft" }, { status: 201 });
  } catch (error) {
    if (uploadedKeys.length) {
      try { await rollbackUploadedObjects(bucket, uploadedKeys); } catch { /* cleanup is best-effort */ }
    }
    const message = error instanceof Error ? error.message : "上传失败";
    return Response.json({ error: message }, { status: 400 });
  }
}
