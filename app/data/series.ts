export type BuiltInSeriesSeed = {
  id: string;
  albumKey: string;
  slug: string;
  title: string;
  description: string;
  coverMediaId: string;
  sortOrder: number;
};

export const BUILT_IN_SERIES: BuiltInSeriesSeed[] = [
  {
    id: "series-neon-east",
    albumKey: "霓虹以东",
    slug: "neon-east",
    title: "霓虹以东",
    description: "从东京的雨与塔出发，沿大阪和临空城的晚霞移动。八月的光在城市上空不断改变形状。",
    coverMediaId: "rinku-afterglow",
    sortOrder: 10,
  },
  {
    id: "series-jiabei",
    albumKey: "嘉北郊野公园",
    slug: "jiabei-country-park",
    title: "嘉北郊野公园",
    description: "稻田、花朵、路标与冬日长椅共同组成一份郊野颜色索引。季节从初秋走到斜阳更低的十二月。",
    coverMediaId: "jiabei-winter-reflection",
    sortOrder: 20,
  },
  {
    id: "series-pudong-haichang-meilan",
    albumKey: "浦东、海昌与美兰湖",
    slug: "pudong-haichang-meilan",
    title: "浦东、海昌与美兰湖",
    description: "一组穿过城市晴空、夜色、水花与秋日街角的短途记录。不同地点被十月连续的行程连接起来。",
    coverMediaId: "tongji-night-rider",
    sortOrder: 30,
  },
  {
    id: "series-dishui-lake",
    albumKey: "滴水湖",
    slug: "dishui-lake",
    title: "滴水湖",
    description: "深秋的小径、白鹭与园窗，让湖岸的三段景色保持安静而疏朗的距离。",
    coverMediaId: "dishui-egret",
    sortOrder: 40,
  },
  {
    id: "series-hongqiao-music-park",
    albumKey: "虹桥机场音乐公园",
    slug: "hongqiao-music-park",
    title: "虹桥机场音乐公园",
    description: "航班从枝影和天空之间经过，银杏则把十一月最后的颜色留在地面附近。",
    coverMediaId: "hongqiao-approach",
    sortOrder: 50,
  },
  {
    id: "series-gucun-park",
    albumKey: "顾村公园",
    slug: "gucun-park",
    title: "顾村公园",
    description: "水岸倒影与缓慢转动的摩天轮，记录一月里两种不同高度的城市风景。",
    coverMediaId: "gucun-waterfront",
    sortOrder: 60,
  },
  {
    id: "series-xunyang-jiujiang",
    albumKey: "九江浔阳区",
    slug: "xunyang-jiujiang",
    title: "九江浔阳区",
    description: "高处交错的道路与舞台上的一束光，让浔阳的日常在移动和停驻之间切换。",
    coverMediaId: "xunyang-stage-figure",
    sortOrder: 70,
  },
  {
    id: "series-wuzhen",
    albumKey: "乌镇",
    slug: "wuzhen-lights",
    title: "乌镇",
    description: "藤蔓之间的一盏灯，作为这段短暂经过留下的唯一坐标。",
    coverMediaId: "wuzhen-sign",
    sortOrder: 80,
  },
  {
    id: "series-jeju",
    albumKey: "济州岛",
    slug: "jeju-island",
    title: "济州岛",
    description: "三天的海岸记录从火山岩、旧钢琴和退潮沙地之间展开，最后抵达松林、白马与持续吹动的海风。",
    coverMediaId: "jeju-copper-sea",
    sortOrder: 90,
  },
  {
    id: "series-beijing-summer",
    albumKey: "北京夏日",
    slug: "beijing-summer",
    title: "北京夏日",
    description: "檐角、喜鹊、天坛与檐兽依次进入北方蓝天，构成七月建筑边缘的一组观察。",
    coverMediaId: "beijing-eaves",
    sortOrder: 100,
  },
];

export function stableSeriesToken(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function defaultSeriesSlug(albumKey: string): string {
  const known = BUILT_IN_SERIES.find((series) => series.albumKey === albumKey);
  return known?.slug ?? `series-${stableSeriesToken(albumKey)}`;
}
