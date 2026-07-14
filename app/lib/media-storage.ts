type DeletingBucket = {
  delete(keys: string | string[]): Promise<void>;
};

export type StoredMediaKeys = {
  object_key: string;
  preview_640_key: string;
  preview_1280_key: string;
  blur_key: string;
  poster_key?: string | null;
};

export function mediaObjectKeys(media: StoredMediaKeys): string[] {
  return Array.from(new Set([
    media.object_key,
    media.preview_640_key,
    media.preview_1280_key,
    media.blur_key,
    media.poster_key,
  ].filter((key): key is string => Boolean(key))));
}

export async function rollbackUploadedObjects(bucket: DeletingBucket | null, keys: string[]): Promise<void> {
  if (!bucket || !keys.length) return;
  await bucket.delete(Array.from(new Set(keys)));
}

export async function deleteMediaObjects(bucket: DeletingBucket, media: StoredMediaKeys): Promise<void> {
  const keys = mediaObjectKeys(media);
  if (keys.length) await bucket.delete(keys);
}
