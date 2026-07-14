export type SeriesInput = {
  title: string;
  slug: string;
  description: string;
  coverMediaId: string | null;
  sortOrder: number;
  status: "draft" | "published";
};

export function validateSeriesInput(value: unknown, current?: SeriesInput): SeriesInput {
  if (!value || typeof value !== "object") throw new Error("系列资料格式无效");
  const input = value as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : current?.title ?? "";
  const slug = typeof input.slug === "string" ? input.slug.trim().toLowerCase() : current?.slug ?? "";
  const description = typeof input.description === "string" ? input.description.trim() : current?.description ?? "";
  const coverMediaId = input.coverMediaId === null
    ? null
    : typeof input.coverMediaId === "string"
      ? input.coverMediaId.trim() || null
      : current?.coverMediaId ?? null;
  const sortOrder = input.sortOrder === undefined ? current?.sortOrder ?? 0 : Number(input.sortOrder);
  const status = input.status === "published" || input.status === "draft" ? input.status : current?.status ?? "draft";

  if (!title || title.length > 80) throw new Error("系列标题需为 1—80 个字符");
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 64) {
    throw new Error("系列链接需为 3—64 位小写字母、数字或单连字符");
  }
  if (description.length > 360) throw new Error("系列简介不能超过 360 个字符");
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) throw new Error("系列排序需为 0—9999 的整数");
  if (coverMediaId && coverMediaId.length > 100) throw new Error("封面作品无效");
  return { title, slug, description, coverMediaId, sortOrder, status };
}
