import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { UploadDescriptorSet } from "./media-validation.ts";
import type { UploadObjectKind, UploadObjects } from "./media-storage.ts";
import { runtimeEnv } from "./runtime-env.ts";

type R2Runtime = { client: S3Client; bucket: string; key: string };

let cached: R2Runtime | null = null;

function required(name: string): string {
  const value = runtimeEnv(name)?.trim();
  if (!value) throw new Error(`缺少媒体存储配置：${name}`);
  return value;
}

function runtime(): R2Runtime {
  const accountId = required("R2_ACCOUNT_ID");
  const accessKeyId = required("R2_ACCESS_KEY_ID");
  const secretAccessKey = required("R2_SECRET_ACCESS_KEY");
  const bucket = required("R2_BUCKET_NAME");
  const key = `${accountId}\u0000${accessKeyId}\u0000${secretAccessKey}\u0000${bucket}`;
  if (cached?.key === key) return cached;
  cached = {
    key,
    bucket,
    client: new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
  return cached;
}

function originalExtension(type: string): string {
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

export function buildUploadObjects(id: string, files: UploadDescriptorSet): UploadObjects {
  const prefix = (runtimeEnv("MEDIA_PREFIX")?.trim() || "development").replace(/^\/+|\/+$/g, "");
  const base = `${prefix}/media/${id}`;
  const entries: Record<UploadObjectKind, string> = {
    original: `${base}/original.${originalExtension(files.original.type)}`,
    preview640: `${base}/preview-640.webp`,
    preview1280: `${base}/preview-1280.webp`,
    blur: `${base}/blur.webp`,
  };
  return Object.fromEntries(Object.entries(entries).map(([kind, key]) => [
    kind,
    { key, ...files[kind as UploadObjectKind] },
  ])) as UploadObjects;
}

export async function createUploadManifest(files: UploadObjects) {
  const { client, bucket } = runtime();
  const pairs = await Promise.all(Object.entries(files).map(async ([kind, file]) => {
    const url = await getSignedUrl(client, new PutObjectCommand({
      Bucket: bucket,
      Key: file.key,
      ContentType: file.type,
      ContentLength: file.size,
    }), { expiresIn: 15 * 60 });
    return [kind, {
      url,
      method: "PUT" as const,
      headers: { "Content-Type": file.type },
    }];
  }));
  return Object.fromEntries(pairs);
}

export async function inspectObject(key: string): Promise<{ size: number; type: string }> {
  const { client, bucket } = runtime();
  const result = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  return { size: Number(result.ContentLength ?? 0), type: result.ContentType ?? "" };
}

export async function deleteObjects(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const { client, bucket } = runtime();
  await client.send(new DeleteObjectsCommand({
    Bucket: bucket,
    Delete: { Quiet: true, Objects: Array.from(new Set(keys)).map((Key) => ({ Key })) },
  }));
}

export async function createDownloadUrl(key: string): Promise<string> {
  const { client, bucket } = runtime();
  return getSignedUrl(client, new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ResponseContentDisposition: "inline",
  }), { expiresIn: 5 * 60 });
}
