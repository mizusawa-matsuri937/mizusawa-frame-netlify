import generated from "./media.generated.json";

export type ViewId = "home" | "gallery" | "timeline" | "atlas" | "spectrum" | "postcard";
export type MediaKind = "photo" | "video";

export type MediaItem = {
  id: string;
  type: MediaKind;
  title: string;
  date: string;
  album: string;
  place: string;
  coordinates: [number, number];
  categories: string[];
  moods: string[];
  src: string;
  srcSet?: { width: number; src: string }[];
  poster?: string;
  blur?: string;
  width: number;
  height: number;
  palette: string[];
  exif: {
    camera: string;
    lens: string;
    focalLength: string;
    aperture: string;
    shutter: string;
    iso: string;
  };
};

export type Place = {
  name: string;
  coordinates: [number, number];
  media: MediaItem[];
};

export const media = generated as MediaItem[];
export const photoMedia = media.filter((item) => item.type === "photo");

export const places: Place[] = Array.from(
  media.reduce((map, item) => {
    const existing = map.get(item.place);
    if (existing) existing.media.push(item);
    else map.set(item.place, { name: item.place, coordinates: item.coordinates, media: [item] });
    return map;
  }, new Map<string, Place>()).values(),
);

export const chapters = [
  { key: "2025-06", label: "JUN.", number: "00", title: "天空先开始移动" },
  { key: "2025-07", label: "JUL.", number: "01", title: "长江边的盛夏序章" },
  { key: "2025-08", label: "AUG.", number: "02", title: "向霓虹以东出发" },
  { key: "2025-09", label: "SEP.", number: "03", title: "城市切片与蓝色生物" },
  { key: "2025-10", label: "OCT.", number: "04", title: "在上海继续散步" },
  { key: "2025-11", label: "NOV.", number: "05", title: "焰火、机场与冬日天空" },
  { key: "2025-12", label: "DEC.", number: "06", title: "航线穿过灰色云层" },
  { key: "2026-03", label: "MAR.", number: "07", title: "海风抵达济州岛" },
].map((chapter) => ({
  ...chapter,
  media: media.filter((item) => item.date.startsWith(chapter.key)),
})).filter((chapter) => chapter.media.length > 0);

export const homeEntries: { id: Exclude<ViewId, "home">; number: string; label: string; zh: string; description: string; mediaId: string }[] = [
  { id: "timeline", number: "01", label: "YEAR IN FRAMES", zh: "年度胶片", description: "从盛夏走到下一次春天", mediaId: "jeju-last-light" },
  { id: "gallery", number: "02", label: "GALLERY", zh: "摄影展厅", description: "三十个被保留下来的瞬间", mediaId: "july-lake-afterglow" },
  { id: "atlas", number: "03", label: "PHOTO ATLAS", zh: "摄影足迹", description: "沿地点重新打开记忆", mediaId: "tokyo-sky-tree" },
  { id: "spectrum", number: "04", label: "SPECTRUM", zh: "色彩漫游", description: "让颜色决定下一张照片", mediaId: "haichang-blue-whale" },
  { id: "postcard", number: "05", label: "POSTCARD", zh: "今日明信片", description: "今天，只看这一张", mediaId: "jeju-mirror" },
];

export const getMediaById = (id: string) => media.find((item) => item.id === id) ?? media[0];
