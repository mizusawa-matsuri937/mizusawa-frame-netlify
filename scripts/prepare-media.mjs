import { execFile } from "node:child_process";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import exifr from "exifr";

const execFileAsync = promisify(execFile);
const ROOT = process.env.MEDIA_SOURCE_ROOT ?? "";
const OUT = path.resolve("public/media");
const DATA_OUT = path.resolve("app/data/media.generated.json");
const TMP = path.resolve(".media-tmp");
const FFMPEG = process.env.FFMPEG_PATH ?? "/opt/homebrew/bin/ffmpeg";

const photos = [
  {
    id: "july-lake-afterglow",
    source: `${ROOT}/摄影图片/静帧 2025-07-08 140255_1.3.1.png`,
    title: "湖面收下最后一束光",
    date: "2025-07-08",
    album: "盛夏序章",
    place: "九江",
    coordinates: [115.9928, 29.712],
    categories: ["自然", "夜色"],
    moods: ["宁静", "热烈"],
  },
  {
    id: "july-rooftop-clouds",
    source: `${ROOT}/摄影图片/夕阳_1.1.1.png`,
    title: "屋顶上方，云在燃烧",
    date: "2025-07-08",
    album: "盛夏序章",
    place: "九江",
    coordinates: [115.9928, 29.712],
    categories: ["城市", "自然"],
    moods: ["热烈", "孤独"],
  },
  {
    id: "tokyo-sky-tree",
    source: `${ROOT}/ 2025 8 5-2025 8 15霓虹/day1 下飞机+秋叶原/静帧 2025-08-06 001916_1.1.2.jpg`,
    title: "抵达之后的第一座塔",
    date: "2025-08-06",
    album: "霓虹以东",
    place: "东京",
    coordinates: [139.6917, 35.6895],
    categories: ["城市", "旅行"],
    moods: ["城市", "宁静"],
  },
  {
    id: "tokyo-above-the-grid",
    source: `${ROOT}/ 2025 8 5-2025 8 15霓虹/day4下北沢 涉谷/Flow_IMG_20250808_160817_01_047.JPG`,
    title: "云层把城市压低",
    date: "2025-08-08",
    album: "霓虹以东",
    place: "东京",
    coordinates: [139.7016, 35.658],
    categories: ["城市", "旅行"],
    moods: ["城市", "孤独"],
  },
  {
    id: "kyoto-window",
    source: `${ROOT}/ 2025 8 5-2025 8 15霓虹/day5 起飞到关西 京都/Snapshot_202508222_020867.JPG`,
    title: "向关西移动",
    date: "2025-08-10",
    album: "霓虹以东",
    place: "京都",
    coordinates: [135.7681, 35.0116],
    categories: ["旅行", "城市"],
    moods: ["孤独", "宁静"],
  },
  {
    id: "rinkū-morning",
    source: `${ROOT}/ 2025 8 5-2025 8 15霓虹/day final 临空城/Flow_IMG_20250814_094004_10_071.JPG`,
    title: "旅程在海边收束",
    date: "2025-08-14",
    album: "霓虹以东",
    place: "大阪",
    coordinates: [135.439, 34.406],
    categories: ["旅行", "自然"],
    moods: ["宁静", "孤独"],
  },
  {
    id: "jiabei-geometry",
    source: `${ROOT}/2025 9 13到十月南京及杂项（大部分fix lut）/2025 9 20嘉北公园/IMG_9578.jpg`,
    title: "结构向天空生长",
    date: "2025-09-20",
    album: "城市切片",
    place: "嘉北郊野公园",
    coordinates: [121.203, 31.426],
    categories: ["城市", "旅行"],
    moods: ["孤独", "城市"],
  },
  {
    id: "jiabei-pumpkins",
    source: `${ROOT}/2025 9 13到十月南京及杂项（大部分fix lut）/2025 9 20嘉北公园/IMG_9546.jpg`,
    title: "秋天被摆成一列",
    date: "2025-09-20",
    album: "城市切片",
    place: "嘉北郊野公园",
    coordinates: [121.203, 31.426],
    categories: ["自然", "旅行"],
    moods: ["宁静", "热烈"],
  },
  {
    id: "october-glass-tower",
    source: `${ROOT}/a7c2  photo 2025 10 19/DSC00014.JPG`,
    title: "云与玻璃的比例",
    date: "2025-10-19",
    album: "十月散步",
    place: "上海",
    coordinates: [121.4737, 31.2304],
    categories: ["城市"],
    moods: ["城市", "宁静"],
  },
  {
    id: "auto-park-yellow",
    source: `${ROOT}/a7c2 汽车博览公园 2025 10 21/DSC00080.JPG`,
    title: "水岸的一点秋黄",
    date: "2025-10-21",
    album: "汽车博览公园",
    place: "上海汽车博览公园",
    coordinates: [121.181, 31.285],
    categories: ["城市", "自然"],
    moods: ["宁静", "城市"],
  },
  {
    id: "auto-park-tree",
    source: `${ROOT}/a7c2 汽车博览公园 2025 10 21/DSC00110.JPG`,
    title: "一棵树站成一座岛",
    date: "2025-10-21",
    album: "汽车博览公园",
    place: "上海汽车博览公园",
    coordinates: [121.181, 31.285],
    categories: ["自然"],
    moods: ["孤独", "宁静"],
  },
  {
    id: "haichang-blue-whale",
    source: `${ROOT}/a7c2 2025 10月浦东＋海昌+美兰湖/photo/DSC00264.JPG`,
    title: "蓝色里的呼吸",
    date: "2025-10-25",
    album: "浦东以南",
    place: "上海海昌海洋公园",
    coordinates: [121.913, 30.913],
    categories: ["自然", "旅行"],
    moods: ["宁静", "孤独"],
  },
  {
    id: "haichang-stage",
    source: `${ROOT}/a7c2 2025 10月浦东＋海昌+美兰湖/photo/DSC00400.JPG`,
    title: "聚光灯落在水面",
    date: "2025-10-25",
    album: "浦东以南",
    place: "上海海昌海洋公园",
    coordinates: [121.913, 30.913],
    categories: ["旅行", "城市"],
    moods: ["热烈", "城市"],
  },
  {
    id: "meilan-lake",
    source: `${ROOT}/a7c2 2025 10月浦东＋海昌+美兰湖/photo/DSC00647.JPG`,
    title: "湖边的低饱和午后",
    date: "2025-10-28",
    album: "浦东以南",
    place: "美兰湖",
    coordinates: [121.35, 31.402],
    categories: ["自然", "城市"],
    moods: ["宁静", "孤独"],
  },
  {
    id: "dishui-fireworks",
    source: `${ROOT}/2025 11 8-11 9 滴水湖 （a7c2）/photo/DSC00905.JPG`,
    title: "雨夜上空的焰火",
    date: "2025-11-08",
    album: "滴水湖",
    place: "滴水湖",
    coordinates: [121.927, 30.891],
    categories: ["夜色", "城市"],
    moods: ["热烈", "霓虹"],
  },
  {
    id: "dishui-flight",
    source: `${ROOT}/2025 11 8-11 9 滴水湖 （a7c2）/photo/DSC00958.JPG`,
    title: "穿过云层的远行",
    date: "2025-11-09",
    album: "滴水湖",
    place: "滴水湖",
    coordinates: [121.927, 30.891],
    categories: ["城市", "旅行"],
    moods: ["孤独", "宁静"],
  },
  {
    id: "hongqiao-overhead",
    source: `${ROOT}/2025 11-12出游 美波live 虹桥机场 醉白池/photo/DSC01179.JPG`,
    title: "航线从头顶掠过",
    date: "2025-11-29",
    album: "机场与庭园",
    place: "虹桥机场",
    coordinates: [121.336, 31.197],
    categories: ["城市", "旅行"],
    moods: ["城市", "热烈"],
  },
  {
    id: "hongqiao-grey-flight",
    source: `${ROOT}/2025 11-12出游 美波live 虹桥机场 醉白池/photo/DSC01285.JPG`,
    title: "灰色天空下的进近",
    date: "2025-12-06",
    album: "机场与庭园",
    place: "虹桥机场",
    coordinates: [121.336, 31.197],
    categories: ["城市", "旅行"],
    moods: ["孤独", "城市"],
  },
  {
    id: "jeju-mirror",
    source: `${ROOT}/2026 3.19 - 3.22 济州岛/photo/DSC02367.JPG`,
    title: "镜子里也有海风",
    date: "2026-03-19",
    album: "济州岛",
    place: "济州岛",
    coordinates: [126.5312, 33.4996],
    categories: ["旅行", "自然"],
    moods: ["宁静", "孤独"],
  },
  {
    id: "jeju-wave",
    source: `${ROOT}/2026 3.19 - 3.22 济州岛/photo/DSC02448.JPG`,
    title: "浪花越过黑色礁石",
    date: "2026-03-20",
    album: "济州岛",
    place: "济州岛",
    coordinates: [126.5312, 33.4996],
    categories: ["自然", "旅行"],
    moods: ["热烈", "宁静"],
  },
  {
    id: "jeju-white-horse",
    source: `${ROOT}/2026 3.19 - 3.22 济州岛/photo/DSC02608.JPG`,
    title: "松林里的白马",
    date: "2026-03-21",
    album: "济州岛",
    place: "济州岛",
    coordinates: [126.5312, 33.4996],
    categories: ["自然", "旅行"],
    moods: ["宁静", "孤独"],
  },
  {
    id: "jeju-last-light",
    source: `${ROOT}/2026 3.19 - 3.22 济州岛/photo/DSC02688.JPG`,
    title: "最后一班夕阳",
    date: "2026-03-21",
    album: "济州岛",
    place: "济州岛",
    coordinates: [126.5312, 33.4996],
    categories: ["自然", "旅行", "夜色"],
    moods: ["热烈", "孤独"],
  },
];

const videos = [
  ["misc-short", `${ROOT}/杂项/A001_07021546_C070.mov`, "城市碎片", "2025-07-02", "上海", [121.4737, 31.2304], ["城市"], ["城市", "孤独"]],
  ["hukou-river", `${ROOT}/湖口2025 7 10/A001_07101223_C077.mov`, "湖口，风从江面来", "2025-07-10", "湖口", [116.244, 29.732], ["自然", "旅行"], ["宁静"]],
  ["jiujiang-summer", `${ROOT}/九江2025 7 15- 8 5一般试图/A001_07201738_C122.mov`, "九江盛夏片段", "2025-07-20", "九江", [115.9928, 29.712], ["城市", "旅行"], ["城市"]],
  ["timelapse-sky", `${ROOT}/延时摄影/A001_06291923_C053.mov`, "天空开始加速", "2025-06-29", "九江", [115.9928, 29.712], ["自然", "夜色"], ["热烈"]],
  ["aquarium-blue", `${ROOT}/2025 9 10上海海洋水族馆/A998_09091342_C128.mov`, "水族馆的蓝色走廊", "2025-09-10", "上海海洋水族馆", [121.497, 31.24], ["自然", "城市"], ["宁静", "霓虹"]],
  ["xingzi-road", `${ROOT}/8月九江➕星子/A998_08292045_C121.mov`, "去往星子的路", "2025-08-29", "星子", [116.045, 29.457], ["旅行", "自然"], ["宁静"]],
  ["zoo-observation", `${ROOT}/2025 9 11上海动物园（大部分用fix的lut）/A998_09111432_C289.mov`, "动物园观察记录", "2025-09-11", "上海动物园", [121.369, 31.193], ["自然", "城市"], ["宁静"]],
  ["liuyang-fireworks", `${ROOT}/2025国庆浏阳花火/A998_10022010_C333.mov`, "浏阳花火", "2025-10-02", "浏阳", [113.643, 28.163], ["夜色", "旅行"], ["热烈", "霓虹"]],
].map(([id, source, title, date, place, coordinates, categories, moods]) => ({
  id,
  source,
  title,
  date,
  album: title,
  place,
  coordinates,
  categories,
  moods,
}));

function hex(value) {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
}

function tint(color, amount) {
  return `#${hex(color.r + amount)}${hex(color.g + amount)}${hex(color.b + amount)}`;
}

async function ensureSource(source) {
  await stat(source);
}

async function processPhoto(item) {
  await ensureSource(item.source);
  const { source: _source, ...publicItem } = item;
  const pipeline = sharp(item.source, { failOn: "none" }).rotate();
  const metadata = await pipeline.metadata();
  const stats = await pipeline.clone().resize({ width: 96, withoutEnlargement: true }).stats();
  const dominant = stats.dominant;

  const sizes = [];
  for (const width of [640, 1280, 2400]) {
    const file = `${item.id}-${width}.webp`;
    await pipeline
      .clone()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: width === 2400 ? 86 : 82, effort: 5 })
      .toFile(path.join(OUT, file));
    sizes.push({ width: Math.min(width, metadata.width ?? width), src: `/media/${file}` });
  }

  const blurFile = `${item.id}-blur.webp`;
  await pipeline.clone().resize({ width: 32 }).blur(1.2).webp({ quality: 38 }).toFile(path.join(OUT, blurFile));

  let parsed = {};
  try {
    parsed = (await exifr.parse(item.source, ["Make", "Model", "LensModel", "FNumber", "ExposureTime", "ISO", "FocalLength"])) ?? {};
  } catch {
    parsed = {};
  }

  return {
    ...publicItem,
    type: "photo",
    src: sizes.at(-1).src,
    srcSet: sizes,
    blur: `/media/${blurFile}`,
    width: metadata.width ?? 1600,
    height: metadata.height ?? 1067,
    palette: [tint(dominant, -42), tint(dominant, 0), tint(dominant, 46)],
    exif: {
      camera: [parsed.Make, parsed.Model].filter(Boolean).join(" ") || "MIZUSAWA ARCHIVE",
      lens: parsed.LensModel || "—",
      focalLength: parsed.FocalLength ? `${Math.round(parsed.FocalLength)} mm` : "—",
      aperture: parsed.FNumber ? `f/${Number(parsed.FNumber).toFixed(1)}` : "—",
      shutter: parsed.ExposureTime ? (parsed.ExposureTime < 1 ? `1/${Math.round(1 / parsed.ExposureTime)} s` : `${parsed.ExposureTime} s`) : "—",
      iso: parsed.ISO ? `ISO ${parsed.ISO}` : "—",
    },
  };
}

async function processVideo(item) {
  await ensureSource(item.source);
  const { source: _source, ...publicItem } = item;
  const output = path.join(OUT, `${item.id}.m4v`);
  await execFileAsync(FFMPEG, [
    "-i", item.source,
    "-t", "10",
    "-vf", "scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", "24",
    "-maxrate", "2200k",
    "-bufsize", "4400k",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "96k",
    "-movflags", "+faststart",
    "-map_metadata", "-1",
    "-y",
    output,
  ], { maxBuffer: 1024 * 1024 * 4 });

  const posterDir = path.join(TMP, item.id);
  await mkdir(posterDir, { recursive: true });
  await execFileAsync("/usr/bin/qlmanage", ["-t", "-s", "1600", "-o", posterDir, output], { maxBuffer: 1024 * 1024 * 4 });
  const generated = (await readdir(posterDir)).find((name) => name.endsWith(".png"));
  if (!generated) throw new Error(`Poster extraction failed for ${item.id}`);
  const posterSource = path.join(posterDir, generated);
  const posterFile = `${item.id}-poster.webp`;
  const posterMeta = await sharp(posterSource).metadata();
  const stats = await sharp(posterSource).resize({ width: 96 }).stats();
  await sharp(posterSource).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(OUT, posterFile));

  return {
    ...publicItem,
    type: "video",
    src: `/media/${item.id}.m4v`,
    poster: `/media/${posterFile}`,
    width: posterMeta.width ?? 1600,
    height: posterMeta.height ?? 900,
    palette: [tint(stats.dominant, -42), tint(stats.dominant, 0), tint(stats.dominant, 46)],
    exif: { camera: "Sony Cinema Line", lens: "—", focalLength: "—", aperture: "—", shutter: "—", iso: "—" },
  };
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await rm(TMP, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await mkdir(TMP, { recursive: true });
  await mkdir(path.dirname(DATA_OUT), { recursive: true });

  const media = [];
  for (const item of photos) {
    console.log(`photo  ${item.id}`);
    media.push(await processPhoto(item));
  }
  for (const item of videos) {
    console.log(`video  ${item.id}`);
    media.push(await processVideo(item));
  }

  await writeFile(DATA_OUT, `${JSON.stringify(media, null, 2)}\n`);
  await rm(TMP, { recursive: true, force: true });
  console.log(`Prepared ${media.length} media items.`);
}

await main();
