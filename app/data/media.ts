import generated from "./media.generated.json";

export type ViewId = "home" | "gallery" | "timeline" | "atlas" | "spectrum" | "postcard";

export type InteractionSummary = {
  average: number | null;
  ratingCount: number;
  favoriteCount: number;
  viewerRating: number | null;
  viewerFavorite: boolean;
};

export type MediaItem = {
  id: string;
  type: "photo" | "video";
  origin: "bundled" | "upload";
  status: "draft" | "published";
  editable: boolean;
  title: string;
  date: string;
  dateLabel?: string;
  album: string;
  place: string;
  coordinates: [number, number];
  categories: string[];
  moods: string[];
  src: string;
  poster?: string;
  srcSet?: { width: number; src: string }[];
  blur?: string;
  hero?: { desktopSrc: string; mobileSrc: string };
  width: number;
  height: number;
  duration?: number;
  palette: string[];
  exif: {
    camera: string;
    lens: string;
    focalLength: string;
    aperture: string;
    shutter: string;
    iso: string;
  };
  interaction: InteractionSummary;
};

export type Place = {
  name: string;
  coordinates: [number, number];
  media: MediaItem[];
};

export type SeriesItem = {
  id: string;
  albumKey: string;
  slug: string;
  title: string;
  description: string;
  coverMediaId: string | null;
  sortOrder: number;
  status: "draft" | "published";
  mediaCount: number;
  dateStart: string | null;
  dateEnd: string | null;
};

const emptyInteraction: InteractionSummary = {
  average: null,
  ratingCount: 0,
  favoriteCount: 0,
  viewerRating: null,
  viewerFavorite: false,
};

export const media = (generated as Omit<MediaItem, "origin" | "status" | "editable" | "interaction">[]).map((item) => ({
  ...item,
  origin: "bundled" as const,
  status: "published" as const,
  editable: false,
  interaction: { ...emptyInteraction },
}));
export const photoMedia = media;

export function buildPlaces(items: MediaItem[]): Place[] {
  return Array.from(items.reduce((map, item) => {
    const existing = map.get(item.place);
    if (existing) existing.media.push(item);
    else map.set(item.place, { name: item.place, coordinates: item.coordinates, media: [item] });
    return map;
  }, new Map<string, Place>()).values());
}

export const places = buildPlaces(media);

const chapterTitles: Record<string, string> = {
  "2025-08": "霓虹与海风开始相遇",
  "2025-09": "在嘉北寻找被选中的颜色",
  "2025-10": "穿过浦东、海昌与美兰湖",
  "2025-11": "航线与湖岸进入深秋",
  "2025-12": "长椅收下冬日余晖",
  "2026-01": "城市上空缓慢转动",
  "2026-02": "乌镇的灯在藤蔓间亮起",
  "2026-03": "海风抵达济州岛",
  "2026-05": "一束舞台光停在衣褶间",
  "2026-07": "北京檐角与北方夏日",
};

const monthLabels = ["JAN.", "FEB.", "MAR.", "APR.", "MAY.", "JUN.", "JUL.", "AUG.", "SEP.", "OCT.", "NOV.", "DEC."];

export function buildChapters(items: MediaItem[]) {
  return Array.from(new Set(items.map((item) => item.date.slice(0, 7))))
    .sort()
    .map((key, index) => ({
    key,
    label: monthLabels[Number(key.slice(5, 7)) - 1],
    number: String(index).padStart(2, "0"),
    title: chapterTitles[key] ?? "光线继续向前移动",
    media: items.filter((item) => item.date.startsWith(key)),
  }));
}

export const chapters = buildChapters(media);

export const homeEntries: { id: Exclude<ViewId, "home">; number: string; label: string; zh: string; description: string; mediaId: string }[] = [
  { id: "timeline", number: "01", label: "YEAR IN FRAMES", zh: "年度胶片", description: "从霓虹夏日走到北方盛夏", mediaId: "gucun-ferris-wheel" },
  { id: "gallery", number: "02", label: "GALLERY", zh: "摄影展厅", description: "每一次被保留下来的光", mediaId: "jeju-stone-marker" },
  { id: "atlas", number: "03", label: "PHOTO ATLAS", zh: "摄影足迹", description: "沿地点重新打开记忆", mediaId: "jeju-low-tide" },
  { id: "spectrum", number: "04", label: "SPECTRUM", zh: "色彩漫游", description: "让颜色决定下一张照片", mediaId: "jeju-copper-sea" },
  { id: "postcard", number: "05", label: "POSTCARD", zh: "今日明信片", description: "今天，只看这一张", mediaId: "dishui-egret" },
];

export const getMediaById = (id: string) => media.find((item) => item.id === id) ?? media[0];

export type ArchiveViewer = {
  signedIn: boolean;
  isOwner: boolean;
  displayName: string | null;
  signInPath: string;
  signOutPath: string;
};

export type ArchivePayload = {
  items: MediaItem[];
  series: SeriesItem[];
  viewer: ArchiveViewer;
  databaseAvailable: boolean;
};
