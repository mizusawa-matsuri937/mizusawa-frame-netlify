export type StoredMediaKeys = {
  object_key: string;
  preview_640_key: string;
  preview_1280_key: string;
  blur_key: string;
  poster_key?: string | null;
};

export type UploadObjectKind = "original" | "preview640" | "preview1280" | "blur";

export type UploadObjectDescriptor = {
  key: string;
  type: string;
  size: number;
  name?: string;
};

export type UploadObjects = Record<UploadObjectKind, UploadObjectDescriptor>;

export function mediaObjectKeys(media: StoredMediaKeys): string[] {
  return Array.from(new Set([
    media.object_key,
    media.preview_640_key,
    media.preview_1280_key,
    media.blur_key,
    media.poster_key,
  ].filter((key): key is string => Boolean(key))));
}

export function uploadObjectKeys(files: UploadObjects): string[] {
  return Array.from(new Set(Object.values(files).map((file) => file.key)));
}

export function storedKeysFromUpload(files: UploadObjects, video: boolean): StoredMediaKeys {
  return {
    object_key: files.original.key,
    preview_640_key: files.preview640.key,
    preview_1280_key: files.preview1280.key,
    blur_key: files.blur.key,
    poster_key: video ? files.preview1280.key : null,
  };
}
