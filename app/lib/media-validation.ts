export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
export const CATEGORIES = ["城市", "自然", "夜色", "旅行", "建筑", "人文"] as const;
export const MOODS = ["宁静", "城市", "自然", "霓虹", "孤独", "热烈"] as const;
export const PHOTO_MAX_BYTES = 25 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 90 * 1024 * 1024;
export const PREVIEW_640_MAX_BYTES = 2 * 1024 * 1024;
export const PREVIEW_1280_MAX_BYTES = 4 * 1024 * 1024;
export const BLUR_MAX_BYTES = 128 * 1024;

export type MediaMetadataInput = {
  type: "photo" | "video";
  title: string;
  date: string;
  album: string;
  place: string;
  longitude: number;
  latitude: number;
  categories: string[];
  moods: string[];
  width: number;
  height: number;
  duration?: number;
  palette: string[];
  exif: Record<string, string>;
  originalName: string;
};

function selected(values: unknown, allowed: readonly string[]): string[] {
  if (!Array.isArray(values)) return [];
  return Array.from(new Set(values.filter((value): value is string => typeof value === "string" && allowed.includes(value))));
}

export function validateMetadata(value: unknown): MediaMetadataInput {
  if (!value || typeof value !== "object") throw new Error("作品资料格式无效");
  const input = value as Record<string, unknown>;
  const type = input.type === "video" ? "video" : input.type === "photo" ? "photo" : null;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const date = typeof input.date === "string" ? input.date.trim() : "";
  const album = typeof input.album === "string" ? input.album.trim() : "";
  const place = typeof input.place === "string" ? input.place.trim() : "";
  const longitude = Number(input.longitude);
  const latitude = Number(input.latitude);
  const width = Number(input.width);
  const height = Number(input.height);
  const duration = input.duration == null ? undefined : Number(input.duration);
  const categories = selected(input.categories, CATEGORIES);
  const moods = selected(input.moods, MOODS);
  const palette = Array.isArray(input.palette)
    ? input.palette.filter((item): item is string => typeof item === "string" && /^#[0-9a-f]{6}$/i.test(item)).slice(0, 3)
    : [];
  const exif = input.exif && typeof input.exif === "object" ? input.exif as Record<string, string> : {};
  const originalName = typeof input.originalName === "string" ? input.originalName.slice(0, 180) : "upload";

  if (!type) throw new Error("只支持照片或视频");
  if (!title || title.length > 80) throw new Error("标题需为 1—80 个字符");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("日期格式应为 YYYY-MM-DD");
  if (!album || album.length > 60) throw new Error("相册名称需为 1—60 个字符");
  if (!place || place.length > 60) throw new Error("地点需为 1—60 个字符");
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error("经度无效");
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error("纬度无效");
  if (!categories.length || !moods.length) throw new Error("至少选择一个分类和一种情绪");
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) throw new Error("媒体尺寸无效");
  if (type === "video" && (!Number.isFinite(duration) || Number(duration) <= 0)) throw new Error("视频时长无效");
  if (palette.length !== 3) throw new Error("需要三个有效的主题颜色");

  return { type, title, date, album, place, longitude, latitude, categories, moods, width, height, duration, palette, exif, originalName };
}

export type FileDescriptor = { type: string; size: number; name?: string };

export function validateOriginalFile(file: FileDescriptor, type: "photo" | "video") {
  const allowed = type === "photo" ? PHOTO_TYPES : VIDEO_TYPES;
  const maximum = type === "photo" ? PHOTO_MAX_BYTES : VIDEO_MAX_BYTES;
  if (!allowed.includes(file.type as never)) throw new Error(type === "photo" ? "照片格式不受支持" : "视频格式不受支持");
  if (file.size <= 0 || file.size > maximum) throw new Error(type === "photo" ? "照片不能超过 25 MB" : "视频不能超过 90 MB");
}

function validatePreviewFile(file: FileDescriptor, label: string, maximum: number): FileDescriptor {
  if (file.type !== "image/webp") throw new Error(`${label}必须是 WebP`);
  if (!Number.isInteger(file.size) || file.size <= 0 || file.size > maximum) throw new Error(`${label}文件过大`);
  return { type: file.type, size: file.size, ...(file.name ? { name: file.name.slice(0, 180) } : {}) };
}

function descriptor(value: unknown, label: string): FileDescriptor {
  if (!value || typeof value !== "object") throw new Error(`缺少${label}`);
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.type !== "string" || !Number.isInteger(candidate.size)) throw new Error(`${label}格式无效`);
  return {
    type: candidate.type,
    size: Number(candidate.size),
    ...(typeof candidate.name === "string" ? { name: candidate.name } : {}),
  };
}

export type UploadDescriptorSet = {
  original: FileDescriptor;
  preview640: FileDescriptor;
  preview1280: FileDescriptor;
  blur: FileDescriptor;
};

export function validateUploadDescriptors(value: unknown, mediaType: "photo" | "video"): UploadDescriptorSet {
  if (!value || typeof value !== "object") throw new Error("缺少上传文件清单");
  const files = value as Record<string, unknown>;
  const original = descriptor(files.original, "原始文件");
  validateOriginalFile(original, mediaType);
  return {
    original: { ...original, name: original.name?.slice(0, 180) },
    preview640: validatePreviewFile(descriptor(files.preview640, "640 预览图"), "640 预览图", PREVIEW_640_MAX_BYTES),
    preview1280: validatePreviewFile(descriptor(files.preview1280, "1280 预览图"), "1280 预览图", PREVIEW_1280_MAX_BYTES),
    blur: validatePreviewFile(descriptor(files.blur, "模糊占位图"), "模糊占位图", BLUR_MAX_BYTES),
  };
}

export function parseByteRange(value: string | null, size: number): { offset: number; length: number } | null | "invalid" {
  if (!value) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match) return "invalid";
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isInteger(suffix) || suffix <= 0) return "invalid";
    const length = Math.min(suffix, size);
    return { offset: size - length, length };
  }
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= size || end < start) return "invalid";
  return { offset: start, length: Math.min(end, size - 1) - start + 1 };
}

export function normalizeReactionInput(
  body: { rating?: number | null; favorite?: boolean },
  current: { rating: number | null; favorite: boolean } = { rating: null, favorite: false },
) {
  const rating = body.rating === undefined ? current.rating : body.rating;
  const favorite = body.favorite === undefined ? current.favorite : Boolean(body.favorite);
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    throw new Error("评分必须是 1—5 的整数或空值");
  }
  return { rating, favorite };
}
