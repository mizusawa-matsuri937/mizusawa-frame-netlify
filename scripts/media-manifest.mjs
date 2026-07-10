const locations = {
  sunshineAquarium: { place: "池袋阳光水族馆", coordinates: [139.7196, 35.729] },
  shibuyaSky: { place: "涩谷 SKY", coordinates: [139.7022, 35.6585] },
  asukayama: { place: "飞鸟山公园", coordinates: [139.7387, 35.7496] },
  tokyoTower: { place: "东京塔", coordinates: [139.7454, 35.6586] },
  umedaSky: { place: "梅田蓝天大厦", coordinates: [135.4897, 34.7053] },
  rinku: { place: "临空城", coordinates: [135.290878, 34.404743] },
  tongjiJiading: { place: "同济大学嘉定校区", coordinates: [121.2145, 31.2855] },
  pudong: { place: "浦东", coordinates: [121.5025, 31.2397] },
  haichang: { place: "上海海昌海洋公园", coordinates: [121.913, 30.913] },
  meilan: { place: "美兰湖", coordinates: [121.35, 31.402] },
  dishui: { place: "滴水湖", coordinates: [121.927, 30.891] },
  hongqiao: { place: "虹桥机场音乐公园", coordinates: [121.336, 31.197] },
  jiabei: { place: "嘉北郊野公园", coordinates: [121.208236, 31.355711] },
  gucun: { place: "顾村公园", coordinates: [121.373, 31.344] },
  jeju: { place: "济州岛", coordinates: [126.5312, 33.4996] },
  wuzhen: { place: "乌镇", coordinates: [120.487, 30.746] },
  xunyang: { place: "九江浔阳区", coordinates: [115.9928, 29.712] },
  beijing: { place: "北京", coordinates: [116.3975, 39.9087] },
};

function group(directory, album, defaults, rows) {
  return rows.map(([id, file, title, overrides = {}]) => ({
    id,
    relativePath: `${directory}/${file}`,
    title,
    album,
    categories: defaults.categories,
    moods: defaults.moods,
    ...defaults.location,
    ...overrides,
  }));
}

const japanDirectory = " 2025 8 5-2025 8 15霓虹";

export const sourceManifest = [
  ...group(japanDirectory, "霓虹以东", { location: locations.sunshineAquarium, categories: ["旅行", "自然"], moods: ["宁静", "自然"] }, [
    ["sunshine-aquarium", "静帧 2025-08-07 001658_1.1.1.JPG", "鲸从蓝色天顶游过", { date: "2025-08-07" }],
  ]),
  ...group(japanDirectory, "霓虹以东", { location: locations.shibuyaSky, categories: ["旅行", "城市", "建筑"], moods: ["城市", "热烈"] }, [
    ["shibuya-sky", "静帧 2025-08-09 005412_1.1.3.jpg", "涩谷上空，光穿过云", { date: "2025-08-09" }],
  ]),
  ...group(japanDirectory, "霓虹以东", { location: locations.rinku, categories: ["旅行", "自然"], moods: ["宁静", "热烈"] }, [
    ["rinku-orange-sea", "Flow_IMG_20250814_184053_01_086.JPG", "临空城的橙色海面"],
    ["rinku-afterglow", "Flow_IMG_20250814_190027_06_087.JPG", "海岸把晚霞铺开"],
  ]),
  ...group(japanDirectory, "霓虹以东", { location: locations.asukayama, categories: ["旅行", "城市", "人文"], moods: ["城市", "宁静"] }, [
    ["asukayama-castle", "IMG_8637.HEIC", "飞鸟山的白色城堡", { date: "2025-08-06", cameraOverride: "Apple iPhone 16 Pro" }],
    ["asukayama-rain", "IMG_8651.HEIC", "雨滴停在东京上空", { date: "2025-08-06", cameraOverride: "Apple iPhone 16 Pro" }],
  ]),
  ...group(japanDirectory, "霓虹以东", { location: locations.tokyoTower, categories: ["旅行", "城市", "建筑", "夜色"], moods: ["霓虹", "城市"] }, [
    ["tokyo-tower-night", "IMG_8742.HEIC", "东京塔点亮夜色", { date: "2025-08-07", cameraOverride: "Apple iPhone 16 Pro" }],
  ]),
  ...group(japanDirectory, "霓虹以东", { location: locations.umedaSky, categories: ["旅行", "城市", "建筑", "人文"], moods: ["城市", "霓虹"] }, [
    ["umeda-after-rain", "IMG_8978.HEIC", "梅田雨后的奔跑", { date: "2025-08-11", cameraOverride: "Apple iPhone 16 Pro" }],
  ]),

  ...group("2025 10 浦东 海昌美兰湖", "浦东、海昌与美兰湖", { location: locations.tongjiJiading, categories: ["城市", "人文"], moods: ["城市", "热烈"] }, [
    ["tongji-white-car", "DSC00133.JPG", "白色车身掠过夜色"],
    ["tongji-night-rider", "DSC00756.JPG", "骑手穿过光的隧道"],
  ]),
  ...group("2025 10 浦东 海昌美兰湖", "浦东、海昌与美兰湖", { location: locations.pudong, categories: ["城市", "建筑"], moods: ["城市", "宁静"] }, [
    ["pudong-fountain", "DSC00210.JPG", "喷泉托起东方明珠"],
    ["pudong-blue-sky", "DSC00230.JPG", "城市在晴空下对齐"],
    ["pudong-no-entry", "DSC00245.JPG", "禁止通行以外是蓝天"],
  ]),
  ...group("2025 10 浦东 海昌美兰湖", "浦东、海昌与美兰湖", { location: locations.haichang, categories: ["旅行", "建筑", "自然"], moods: ["热烈", "自然"] }, [
    ["haichang-orcas", "DSC00247.JPG", "虎鲸跃出水花"],
  ]),
  ...group("2025 10 浦东 海昌美兰湖", "浦东、海昌与美兰湖", { location: locations.meilan, categories: ["城市", "自然", "人文"], moods: ["宁静", "城市"] }, [
    ["meilan-yellow-bike", "DSC00872.JPG", "一辆黄车停在秋天"],
  ]),

  ...group("2025 11 8-11 9 滴水湖 （a7c2）", "滴水湖", { location: locations.dishui, categories: ["自然", "旅行"], moods: ["宁静", "自然"] }, [
    ["dishui-autumn-path", "DSC00968.JPG", "小径绕进深秋"],
    ["dishui-moon-gate", "DSC00983.JPG", "园窗框住湖岸", { categories: ["建筑", "自然", "旅行"] }],
    ["dishui-egret", "DSC00992.JPG", "白鹭掠过滴水湖岸", { hero: { desktopFocus: [0.7, 0.47], mobileFocus: [0.7, 0.4] } }],
  ]),

  ...group("2025 11-12 虹桥机场音乐公园", "虹桥机场音乐公园", { location: locations.hongqiao, categories: ["城市", "旅行"], moods: ["城市", "热烈"] }, [
    ["hongqiao-overhead", "DSC01192.JPG", "航班从正上方经过"],
    ["hongqiao-approach", "DSC01327.JPG", "枝影接住进近的航班"],
    ["hongqiao-ginkgo", "DSC01427.JPG", "一片银杏留在蓝天", { categories: ["自然", "城市"], moods: ["宁静", "自然"] }],
  ]),

  ...group("2025 9.20 嘉北郊野公园", "嘉北郊野公园", { location: locations.jiabei, categories: ["自然", "旅行"], moods: ["宁静", "自然"] }, [
    ["jiabei-lotus", "静帧 2025-09-20 193812_1.1.1.jpg", "荷叶间只亮着一朵花", { date: "2025-09-20" }],
    ["jiabei-color-tower", "静帧 2025-09-20 193812_1.14.1.jpg", "彩色塔尖越过稻田", { date: "2025-09-20", categories: ["自然", "建筑"] }],
    ["jiabei-yellow-road", "静帧 2025-09-20 193812_1.2.1.jpg", "黄色道路伸向树林", { date: "2025-09-20", categories: ["自然", "人文"] }],
    ["jiabei-speed-five", "静帧 2025-09-20 193812_1.3.1.jpg", "限速五公里", { date: "2025-09-20", categories: ["人文", "自然"] }],
    ["jiabei-green-stair", "静帧 2025-09-20 193812_1.4.1.jpg", "楼梯在绿窗前转弯", { date: "2025-09-20", categories: ["建筑", "人文"] }],
    ["jiabei-hydrangea", "静帧 2025-09-20 193812_1.5.1.jpg", "紫色绣球从黑白里醒来", { date: "2025-09-20" }],
    ["jiabei-orange-branch", "静帧 2025-09-20 193812_1.6.1.jpg", "秋色停在一根枝条上", { date: "2025-09-20" }],
    ["jiabei-red-vending", "静帧 2025-09-20 193812_1.7.1.jpg", "红色售货机站在田边", { date: "2025-09-20", categories: ["人文", "自然"], moods: ["孤独", "城市"] }],
    ["jiabei-purple-flower", "静帧 2025-09-20 193812_1.9.1.jpg", "一朵紫花望向稻田", { date: "2025-09-20" }],
    ["jiabei-pole-grey", "IMG_9533.jpg", "电线杆划开阴天", { categories: ["人文", "建筑"], moods: ["孤独", "城市"] }],
    ["jiabei-pole-lines", "IMG_9545.jpg", "电线沿天空向上", { categories: ["人文", "建筑"], moods: ["孤独", "城市"] }],
    ["jiabei-eaves", "IMG_9581.jpg", "屋檐切开一方白昼", { categories: ["建筑", "人文"], moods: ["孤独", "城市"] }],
  ]),

  ...group("2026 3.19-3.22济州岛", "济州岛", { location: locations.jeju, categories: ["旅行", "自然"], moods: ["宁静", "自然"] }, [
    ["jeju-red-church", "DSC02289.JPG", "红色屋顶举起十字架", { categories: ["旅行", "建筑"] }],
    ["jeju-quiet-cove", "DSC02291.JPG", "海岸弯成安静的弧线"],
    ["jeju-volcanic-coast", "DSC02294.JPG", "火山岩伸进蓝色海面"],
    ["jeju-hillside-town", "DSC02309.JPG", "山坡上摊开海边小城", { categories: ["旅行", "城市"] }],
    ["jeju-doll-overlook", "DSC02319.JPG", "旅行玩偶望向海岸", { categories: ["旅行", "人文"] }],
    ["jeju-town-coast", "DSC02327.JPG", "海岸线从城镇旁展开", { categories: ["旅行", "城市", "自然"] }],
    ["jeju-old-piano", "DSC02335.JPG", "海风吹过一架旧钢琴", { categories: ["旅行", "人文"] }],
    ["jeju-stone-marker", "DSC02339.JPG", "海风把石头叠成路标", { hero: { desktopFocus: [0.35, 0.58], mobileFocus: [0.35, 0.6], mobileZoom: 1.25 } }],
    ["jeju-stone-horizon", "DSC02341.JPG", "石塔与海平线"],
    ["jeju-doll-rocks", "DSC02355.JPG", "玩偶躲进黑色礁石", { categories: ["旅行", "人文", "自然"] }],
    ["jeju-sea-mirror-one", "DSC02362.JPG", "路镜只映出海面", { categories: ["旅行", "建筑", "自然"] }],
    ["jeju-sea-mirror-two", "DSC02369.JPG", "另一面海留在镜中", { categories: ["旅行", "建筑", "自然"] }],
    ["jeju-volcanic-trail", "DSC02380.JPG", "小径穿过火山海岸"],
    ["jeju-cap-rocks", "DSC02407.JPG", "帽子落在礁石之间", { categories: ["旅行", "人文", "自然"] }],
    ["jeju-cap-blue", "DSC02410.JPG", "帽檐前是一块碧海", { categories: ["旅行", "人文", "自然"] }],
    ["jeju-wave-rise", "DSC02426.JPG", "浪花越过黑色礁石", { moods: ["热烈", "自然"] }],
    ["jeju-wave-burst", "DSC02445.JPG", "海浪在岩壁前炸开", { moods: ["热烈", "自然"] }],
    ["jeju-wave-white", "DSC02456.JPG", "白浪把礁石淹没", { moods: ["热烈", "自然"] }],
    ["jeju-sand-number", "DSC02483.JPG", "沙滩写下三七七三", { categories: ["旅行", "人文", "自然"] }],
    ["jeju-low-tide", "DSC02502.JPG", "潮水退去以后", { categories: ["旅行", "人文", "自然"], hero: { desktopFocus: [0.5, 0.57], mobileFocus: [0.5, 0.52], mobileZoom: 1.2 } }],
    ["jeju-cap-doll", "DSC02532.JPG", "帽子和玩偶晒着海风", { categories: ["旅行", "人文"] }],
    ["jeju-piano-memory", "DSC02535.JPG", "旧钢琴收下旅途纪念", { categories: ["旅行", "人文"] }],
    ["jeju-sunset-crowd", "DSC02538.JPG", "夕阳在人群之间落海", { categories: ["旅行", "人文", "夜色"], moods: ["热烈", "城市"] }],
    ["jeju-golden-tide", "DSC02549.JPG", "栏杆外的金色潮汐", { categories: ["旅行", "人文", "夜色"], moods: ["热烈", "城市"] }],
    ["jeju-copper-sea", "DSC02586.JPG", "暮色把海面染成铜色", { categories: ["旅行", "自然", "夜色"], moods: ["热烈", "孤独"], hero: { desktopFocus: [0.67, 0.59], mobileFocus: [0.67, 0.72], mobileZoom: 1.25 } }],
    ["jeju-lone-pine", "DSC02602.JPG", "孤松站在旷野里", { moods: ["孤独", "宁静"] }],
    ["jeju-white-horse-graze", "DSC02603.JPG", "白马低头寻找春草"],
    ["jeju-white-horse", "DSC02612.JPG", "松林里的白马"],
    ["jeju-wooden-steps", "DSC02622.JPG", "木阶通往海风深处", { categories: ["旅行", "建筑", "自然"] }],
    ["jeju-doll-coast", "DSC02657.JPG", "旅途纪念望向海岸", { categories: ["旅行", "人文"] }],
    ["jeju-stone-sunset", "DSC02667.JPG", "落日藏在石塔背后", { categories: ["旅行", "建筑", "夜色"], moods: ["孤独", "热烈"] }],
    ["jeju-twin-rocks", "DSC02668.JPG", "双生礁石守着蓝海"],
  ]),

  ...group("杂项", "北京夏日", { location: locations.beijing, categories: ["旅行", "建筑", "人文"], moods: ["城市", "宁静"] }, [
    ["beijing-temple", "2026 7.2-7.5 北京 - 00000001.jpg", "天坛越过松林", { date: "2026-07-02", dateLabel: "2026.07.02—07.05" }],
    ["beijing-eaves", "2026 7.2-7.5 北京 - 00000002.jpg", "檐角排开北京的天空", { date: "2026-07-02", dateLabel: "2026.07.02—07.05" }],
    ["beijing-magpie", "2026 7.2-7.5 北京 - 00000003.jpg", "一只喜鹊走过青砖", { date: "2026-07-02", dateLabel: "2026.07.02—07.05", categories: ["旅行", "人文", "自然"] }],
    ["beijing-roof-figures", "DSC02860.JPG", "檐兽排向北方蓝天"],
  ]),
  ...group("杂项", "嘉北郊野公园", { location: locations.jiabei, categories: ["自然", "人文"], moods: ["宁静", "自然"] }, [
    ["jiabei-winter-bench", "DSC01562.JPG", "长椅收下冬日斜阳"],
    ["jiabei-winter-reflection", "DSC01569.JPG", "夕阳在树林间完成倒影"],
  ]),
  ...group("杂项", "顾村公园", { location: locations.gucun, categories: ["城市", "自然", "人文"], moods: ["宁静", "城市"] }, [
    ["gucun-waterfront", "DSC01685.JPG", "水岸倒映顾村秋色"],
    ["gucun-ferris-wheel", "DSC01717.JPG", "城市上空缓慢转动", { categories: ["城市", "建筑", "旅行"], moods: ["城市", "热烈"], hero: { desktopFocus: [0.5, 0.48], mobileFocus: [0.52, 0.4] } }],
  ]),
  ...group("杂项", "九江浔阳区", { location: locations.xunyang, categories: ["城市", "人文"], moods: ["城市", "孤独"] }, [
    ["xunyang-overhead-road", "DSC01842.JPG", "两辆车在高处交错"],
    ["xunyang-stage-figure", "DSC02727.JPG", "舞台光停在衣褶之间", { categories: ["人文", "夜色"], moods: ["热烈", "孤独"] }],
  ]),
  ...group("杂项", "乌镇", { location: locations.wuzhen, categories: ["旅行", "建筑", "人文"], moods: ["宁静", "城市"] }, [
    ["wuzhen-sign", "DSC02165.JPG", "乌镇的灯在藤蔓间亮起"],
  ]),
];

export const expectedMediaCount = 76;
