"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent } from "react";
import ArchiveManager from "./ArchiveManager";
import IdentityDialog from "./IdentityDialog";
import LiquidAtmosphere from "./LiquidAtmosphere";
import ShareButton from "./ShareButton";
import { buildChapters, buildPlaces, homeEntries, media as fallbackMedia, type ArchivePayload, type ArchiveViewer, type InteractionSummary, type MediaItem, type SeriesItem, type ViewId } from "./data/media";
import { optimisticInteraction } from "./lib/reactions";

const VIEW_LABELS: Record<Exclude<ViewId, "home">, { eyebrow: string; title: string; note: string }> = {
  gallery: { eyebrow: "02 / GALLERY", title: "摄影展厅", note: "持续生长的光与时间" },
  timeline: { eyebrow: "01 / YEAR IN FRAMES", title: "年度胶片", note: "2025.08 — 2026.07" },
  atlas: { eyebrow: "03 / PHOTO ATLAS", title: "摄影足迹", note: "从地点重新打开记忆" },
  spectrum: { eyebrow: "04 / SPECTRUM", title: "色彩漫游", note: "按色彩与情绪探索" },
  postcard: { eyebrow: "05 / POSTCARD", title: "今日明信片", note: "一天，一张照片" },
};

function viewFromHash(): ViewId {
  if (typeof window === "undefined") return "home";
  const value = window.location.hash.replace("#", "") as ViewId;
  return ["gallery", "timeline", "atlas", "spectrum", "postcard"].includes(value) ? value : "home";
}

function displayDate(item: MediaItem) {
  return item.dateLabel ?? item.date.replaceAll("-", ".");
}

function dispatchAudioEvent(name: "archive-video-play" | "archive-video-stop") {
  window.dispatchEvent(new CustomEvent(name));
}

type IdleCapableWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

const warmedImageSources = new Set<string>();
const activeImageWarmups = new Map<string, HTMLImageElement>();
const warmedViews = new Set<Exclude<ViewId, "home">>();

function dataSaverEnabled() {
  if (typeof navigator === "undefined") return true;
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
}

function mediaPreviewSource(item: MediaItem) {
  if (item.type === "video") return item.poster;
  return item.srcSet?.find((source) => source.width === 1280)?.src ?? item.src;
}

function warmImageSource(source: string | undefined) {
  if (!source || typeof Image === "undefined" || warmedImageSources.has(source)) return;
  warmedImageSources.add(source);
  const image = new Image();
  image.decoding = "async";
  image.src = source;
  activeImageWarmups.set(source, image);
  const release = () => activeImageWarmups.delete(source);
  image.addEventListener("load", () => {
    if (typeof image.decode === "function") void image.decode().catch(() => undefined).finally(release);
    else release();
  }, { once: true });
  image.addEventListener("error", release, { once: true });
}

function viewWarmupItems(view: Exclude<ViewId, "home">, items: MediaItem[]) {
  if (view === "timeline") return buildChapters(items).slice(0, 4).flatMap((chapter) => chapter.media.slice(0, 2));
  if (view === "atlas") return buildPlaces(items).slice(0, 2).flatMap((place) => place.media.slice(0, 3));
  if (view === "spectrum") return items.filter((item) => item.type === "photo").slice(0, 8);
  if (view === "postcard") {
    const photos = items.filter((item) => item.type === "photo");
    const index = dateHash(new Date().toLocaleDateString("zh-CN")) % Math.max(1, photos.length);
    return photos[index] ? [photos[index]] : [];
  }
  return items.slice(0, 8);
}

function warmViewAssets(view: Exclude<ViewId, "home">, items: MediaItem[]) {
  if (typeof window === "undefined" || dataSaverEnabled() || warmedViews.has(view)) return;
  warmedViews.add(view);
  if (view === "atlas") void import("maplibre-gl");
  viewWarmupItems(view, items).forEach((item) => warmImageSource(mediaPreviewSource(item)));
}

function scheduleHeroWarmup(items: MediaItem[]) {
  if (typeof window === "undefined" || dataSaverEnabled()) return () => undefined;
  const warm = () => {
    const mobile = window.matchMedia("(max-width: 720px)").matches;
    homeEntries.forEach((entry) => {
      const item = items.find((candidate) => candidate.id === entry.mediaId);
      warmImageSource(item?.hero ? (mobile ? item.hero.mobileSrc : item.hero.desktopSrc) : mediaPreviewSource(item ?? fallbackMedia[0]));
    });
  };
  const idleWindow = window as IdleCapableWindow;
  if (idleWindow.requestIdleCallback) {
    const handle = idleWindow.requestIdleCallback(warm, { timeout: 1400 });
    return () => idleWindow.cancelIdleCallback?.(handle);
  }
  const handle = window.setTimeout(warm, 180);
  return () => window.clearTimeout(handle);
}

export function MediaVisual({ item, eager = false, cover = false, className = "", controls = false }: { item: MediaItem; eager?: boolean; cover?: boolean; className?: string; controls?: boolean }) {
  if (cover && item.hero) {
    return (
      <picture>
        <source media="(max-width: 720px)" srcSet={item.hero.mobileSrc} />
        <img className={className} src={item.hero.desktopSrc} width={2400} height={1350} alt={`${item.title}，${item.place}`} loading="eager" fetchPriority="high" decoding="async" draggable={false} />
      </picture>
    );
  }

  if (item.type === "video") {
    return (
      <video
        className={className}
        src={item.src}
        poster={item.poster}
        controls={controls}
        muted={!controls}
        loop={!controls}
        playsInline
        preload={controls ? "metadata" : "none"}
        onPlay={() => { if (controls) dispatchAudioEvent("archive-video-play"); }}
        onPause={() => { if (controls) dispatchAudioEvent("archive-video-stop"); }}
        onEnded={() => { if (controls) dispatchAudioEvent("archive-video-stop"); }}
        onMouseEnter={(event) => {
          if (controls || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
          if (!connection?.saveData && window.matchMedia("(hover: hover)").matches) void event.currentTarget.play();
        }}
        onMouseLeave={(event) => {
          if (controls) return;
          event.currentTarget.pause();
          event.currentTarget.currentTime = 0;
        }}
      />
    );
  }

  return (
    <img
      className={className}
      src={item.srcSet?.find((size) => size.width === 1280)?.src ?? item.src}
      srcSet={item.srcSet?.map((size) => `${size.src} ${size.width}w`).join(", ")}
      sizes="(max-width: 720px) 92vw, (max-width: 1200px) 48vw, 31vw"
      width={item.width}
      height={item.height}
      alt={`${item.title}，${item.place}，${item.date}`}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      draggable={false}
    />
  );
}

function MediaCard({ item, onOpen, index = 0 }: { item: MediaItem; onOpen: (item: MediaItem) => void; index?: number }) {
  return (
    <motion.button
      type="button"
      className="media-card"
      onClick={() => onOpen(item)}
      aria-label={`打开作品：${item.title}`}
      data-testid={`media-${item.id}`}
      initial={index < 8 ? { opacity: 0, y: 22 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.035, duration: 0.55 }}
    >
      <span className="media-card__visual" style={{ backgroundImage: item.blur ? `url(${item.blur})` : undefined }}>
        <MediaVisual item={item} eager={index < 4} />
        {item.type === "video" && <i className="media-card__play">PLAY</i>}
      </span>
      <span className="media-card__veil" />
      <span className="media-card__meta">
        <span>{item.place}</span>
        <span>{item.interaction.average ? `★ ${item.interaction.average}` : displayDate(item)}{item.interaction.viewerFavorite ? " · ♥" : ""}</span>
      </span>
    </motion.button>
  );
}

type TransitionPoint = { x: number; y: number; size: number };

function WaterTransition({ visible, point }: { visible: boolean; point: TransitionPoint }) {
  const style = {
    "--drop-x": point.x + "px",
    "--drop-y": point.y + "px",
    "--ripple-size": point.size + "px",
  } as CSSProperties;
  return (
    <AnimatePresence>
      {visible && (
        <motion.div className="water-transition" style={style} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
          <i className="water-transition__lens" />
          <i className="water-transition__ring water-transition__ring--one" />
          <i className="water-transition__ring water-transition__ring--two" />
          <i className="water-transition__ring water-transition__ring--three" />
          <i className="water-transition__drop" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Home({ onNavigate, items }: { onNavigate: (view: Exclude<ViewId, "home">) => void; items: MediaItem[] }) {
  const [active, setActive] = useState(homeEntries[0]);
  const hero = items.find((item) => item.id === active.mediaId) ?? fallbackMedia[0];
  const photoCount = items.filter((item) => item.type === "photo").length;
  const videoCount = items.filter((item) => item.type === "video").length;

  useEffect(() => scheduleHeroWarmup(items), [items]);

  const preview = (entry: (typeof homeEntries)[number]) => {
    warmViewAssets(entry.id, items);
    setActive(entry);
  };

  return (
    <motion.main className="home" key="home" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 1 }}>
      <AnimatePresence mode="popLayout">
        <motion.div
          key={hero.id}
          className="home__image"
          initial={{ opacity: 0, scale: 1.07, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 1.025 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <MediaVisual item={hero} eager cover />
        </motion.div>
      </AnimatePresence>
      <div className="home__scrim" />
      <div className="grain" aria-hidden="true" />

      <header className="home__header">
        <a className="brand" href="#" aria-label="返回首页">
          <span>MIZUSAWA</span><i /> <span>FRAME</span>
        </a>
        <div className="home__edition">
          <span>PHOTO ARCHIVE</span>
          <span>{photoCount} FRAMES{videoCount ? ` / ${videoCount} MOTION` : ""}</span>
        </div>
      </header>

      <section className="home__intro">
        <p>光线经过之后，<br />有些瞬间选择留下。</p>
        <span>{active.description}</span>
      </section>

      <nav className="home__menu" aria-label="主要功能">
        {homeEntries.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={active.id === entry.id ? "home-link is-active" : "home-link"}
            onMouseEnter={() => preview(entry)}
            onFocus={() => preview(entry)}
            onClick={() => onNavigate(entry.id)}
            data-testid={`nav-${entry.id}`}
          >
            <span className="home-link__number">{entry.number}</span>
            <span className="home-link__title">{entry.label}</span>
            <span className="home-link__zh">{entry.zh}</span>
            <span className="home-link__arrow">↗</span>
          </button>
        ))}
      </nav>

      <footer className="home__footer">
        <span>TOKYO · OSAKA · SHANGHAI · JIUJIANG · JEJU · BEIJING</span>
        <span className="scroll-cue"><i /> SELECT A CHAPTER</span>
      </footer>
    </motion.main>
  );
}

function ViewShell({ view, onBack, children }: { view: Exclude<ViewId, "home">; onBack: () => void; children: React.ReactNode }) {
  const label = VIEW_LABELS[view];
  return (
    <motion.main
      className={`view view--${view}`}
      key={view}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 1 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="view-header">
        <button type="button" className="back-button" onClick={onBack} aria-label="返回首页" data-testid="back-home">
          <span>←</span> M / F
        </button>
        <div className="view-heading">
          <span>{label.eyebrow}</span>
          <strong>{label.title}</strong>
        </div>
        <p>{label.note}</p>
      </header>
      {children}
    </motion.main>
  );
}

export function SeriesGrid({ series, items }: { series: SeriesItem[]; items: MediaItem[] }) {
  return (
    <div className="series-grid">
      {series.filter((entry) => entry.status === "published" && entry.mediaCount > 0).map((entry, index) => {
        const cover = items.find((item) => item.id === entry.coverMediaId) ?? items.find((item) => item.album === entry.albumKey);
        return (
          <a className="series-card" href={`/series/${entry.slug}`} key={entry.id}>
            <span className="series-card__visual">{cover && <MediaVisual item={cover} eager={index < 2} />}</span>
            <span className="series-card__index">{String(index + 1).padStart(2, "0")}</span>
            <span className="series-card__copy">
              <strong>{entry.title}</strong>
              <p>{entry.description}</p>
              <small>{entry.mediaCount} FRAMES · {entry.dateStart?.slice(0, 4) ?? "—"}{entry.dateEnd && entry.dateEnd.slice(0, 4) !== entry.dateStart?.slice(0, 4) ? `—${entry.dateEnd.slice(0, 4)}` : ""}</small>
            </span>
            <i>↗</i>
          </a>
        );
      })}
    </div>
  );
}

function GalleryView({ items, series, viewer, onOpen, onLogin }: { items: MediaItem[]; series: SeriesItem[]; viewer: ArchiveViewer; onOpen: (item: MediaItem, collection: MediaItem[]) => void; onLogin: () => void }) {
  const filters = ["全部", "照片", "视频", "我的收藏", "城市", "自然", "夜色", "旅行", "建筑", "人文"];
  const [filter, setFilter] = useState("全部");
  const [mode, setMode] = useState<"works" | "series">("works");
  const filtered = useMemo(() => {
    if (filter === "全部") return items;
    if (filter === "照片") return items.filter((item) => item.type === "photo");
    if (filter === "视频") return items.filter((item) => item.type === "video");
    if (filter === "我的收藏") return items.filter((item) => item.interaction.viewerFavorite);
    return items.filter((item) => item.categories.includes(filter));
  }, [filter, items]);

  const countFor = (value: string) => {
    if (value === "全部") return items.length;
    if (value === "照片") return items.filter((item) => item.type === "photo").length;
    if (value === "视频") return items.filter((item) => item.type === "video").length;
    if (value === "我的收藏") return items.filter((item) => item.interaction.viewerFavorite).length;
    return items.filter((item) => item.categories.includes(value)).length;
  };

  return (
    <section className="gallery-content">
      <div className="gallery-mode" role="tablist" aria-label="展厅浏览方式">
        <button type="button" role="tab" aria-selected={mode === "works"} className={mode === "works" ? "is-active" : ""} onClick={() => setMode("works")}>全部作品</button>
        <button type="button" role="tab" aria-selected={mode === "series"} className={mode === "series" ? "is-active" : ""} onClick={() => setMode("series")}>作品系列 <sup>{series.filter((entry) => entry.status === "published" && entry.mediaCount > 0).length}</sup></button>
      </div>
      {mode === "works" && <><div className="filter-row" aria-label="作品筛选">
        {filters.map((item) => (
          <button type="button" key={item} aria-pressed={filter === item} className={filter === item ? "is-active" : ""} onClick={() => {
            if (item === "我的收藏" && !viewer.signedIn) onLogin();
            else setFilter(item);
          }}>
            {item}<sup>{countFor(item)}</sup>
          </button>
        ))}
      </div>
      <motion.div layout className="masonry" data-testid="gallery-grid">
        <AnimatePresence mode="popLayout">
          {filtered.map((item, index) => <MediaCard key={item.id} item={item} index={index} onOpen={(selected) => onOpen(selected, filtered)} />)}
        </AnimatePresence>
      </motion.div></>}
      {mode === "series" && <SeriesGrid series={series} items={items} />}
    </section>
  );
}

function TimelineView({ items, onOpen }: { items: MediaItem[]; onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const chapters = useMemo(() => buildChapters(items), [items]);
  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!timelineRef.current || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    const frameStrip = (event.target as HTMLElement).closest<HTMLElement>(".timeline-chapter__frames");
    if (frameStrip && frameStrip.scrollWidth > frameStrip.clientWidth) {
      const previous = frameStrip.scrollLeft;
      frameStrip.scrollLeft += event.deltaY;
      if (frameStrip.scrollLeft !== previous) return;
    }
    timelineRef.current.scrollLeft += event.deltaY;
  };

  return (
    <section className="timeline-wrap">
      <div className="timeline-intro">
        <p>ONE YEAR,<br />IN FRAMES.</p>
        <span>拖动胶片或使用滚轮<br />在月份之间移动</span>
      </div>
      <div className="timeline-strip" ref={timelineRef} onWheel={handleWheel} tabIndex={0} aria-label="年度照片时间线">
        {chapters.map((chapter) => (
          <article className="timeline-chapter" key={chapter.key} style={{ "--frame-count": chapter.media.length } as React.CSSProperties}>
            <div className="timeline-chapter__head">
              <span>{chapter.number}</span>
              <strong>{chapter.label}</strong>
              <p>{chapter.title}</p>
            </div>
            <div className="timeline-chapter__frames">
              {chapter.media.map((item, index) => (
                <button type="button" key={item.id} onClick={() => onOpen(item, chapter.media)} aria-label={`打开${item.title}`}>
                  <span className={index % 3 === 1 ? "frame is-tall" : "frame"}>
                    <MediaVisual item={item} />
                  </span>
                  <small>{item.place} · {item.date.slice(5).replace("-", ".")}</small>
                </button>
              ))}
            </div>
          </article>
        ))}
        <div className="timeline-end">
          <span>TO BE</span><strong>CONTINUED</strong><i>→</i>
        </div>
      </div>
    </section>
  );
}

function AtlasView({ items, onOpen }: { items: MediaItem[]; onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const mapNode = useRef<HTMLDivElement>(null);
  const places = useMemo(() => buildPlaces(items), [items]);
  const [selectedName, setSelectedName] = useState(places[0]?.name ?? "");
  const [mapError, setMapError] = useState(false);
  const selected = places.find((place) => place.name === selectedName) ?? places[0];

  useEffect(() => {
    let disposed = false;
    let map: import("maplibre-gl").Map | undefined;
    const start = async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (disposed || !mapNode.current) return;
        map = new maplibre.Map({
          container: mapNode.current,
          style: "https://tiles.openfreemap.org/styles/dark",
          center: [127.8, 32.2],
          zoom: 3.25,
          attributionControl: false,
        });
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right");
        map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-left");
        map.on("load", () => {
          if (!map) return;
          map.addSource("archive-places", {
            type: "geojson",
            cluster: true,
            clusterMaxZoom: 10,
            clusterRadius: 44,
            data: {
              type: "FeatureCollection",
              features: places.map((place) => ({
                type: "Feature",
                geometry: { type: "Point", coordinates: place.coordinates },
                properties: { name: place.name, count: place.media.length },
              })),
            },
          });
          map.addLayer({ id: "clusters", type: "circle", source: "archive-places", filter: ["has", "point_count"], paint: { "circle-color": "#f0ece4", "circle-radius": ["step", ["get", "point_count"], 19, 4, 24], "circle-opacity": 0.92 } });
          map.addLayer({ id: "cluster-count", type: "symbol", source: "archive-places", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 11 }, paint: { "text-color": "#0a0a0a" } });
          map.addLayer({ id: "places", type: "circle", source: "archive-places", filter: ["!", ["has", "point_count"]], paint: { "circle-color": "#f0ece4", "circle-stroke-color": "#0a0a0a", "circle-stroke-width": 5, "circle-radius": 8 } });
          map.on("click", "places", (event) => {
            const name = event.features?.[0]?.properties?.name;
            if (typeof name === "string") setSelectedName(name);
          });
          map.on("click", "clusters", (event) => {
            const coordinates = (event.features?.[0]?.geometry as { coordinates?: [number, number] } | undefined)?.coordinates;
            if (coordinates) map?.easeTo({ center: coordinates, zoom: Math.min((map?.getZoom() ?? 4) + 2, 11) });
          });
          map.on("mouseenter", "places", () => { if (map) map.getCanvas().style.cursor = "pointer"; });
          map.on("mouseleave", "places", () => { if (map) map.getCanvas().style.cursor = ""; });
        });
        map.on("error", () => {
          if (!map?.isStyleLoaded()) setMapError(true);
        });
      } catch {
        setMapError(true);
      }
    };
    void start();
    return () => {
      disposed = true;
      map?.remove();
    };
  }, [places]);

  return (
    <section className="atlas-content">
      <div className="atlas-map" ref={mapNode} aria-label="摄影地点互动地图" />
      {mapError && (
        <div className="atlas-fallback">
          <p>地图暂时离线，仍可按地点浏览。</p>
          {places.map((place) => <button type="button" key={place.name} onClick={() => setSelectedName(place.name)}>{place.name}</button>)}
        </div>
      )}
      <div className="atlas-index">
        <span>{String(places.indexOf(selected) + 1).padStart(2, "0")} / {String(places.length).padStart(2, "0")}</span>
        <p>从一个地点<br />移动到下一段记忆</p>
      </div>
      {selected && (
        <motion.aside className="place-panel" key={selected.name} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
          <span>SELECTED PLACE</span>
          <h2>{selected.name}</h2>
          <p>{selected.coordinates[1].toFixed(3)}° N<br />{selected.coordinates[0].toFixed(3)}° E</p>
          <div className="place-panel__media">
            {selected.media.slice(0, 3).map((item) => (
              <button type="button" key={item.id} onClick={() => onOpen(item, selected.media)} aria-label={`打开${item.title}`}>
                <MediaVisual item={item} /><i>↗</i>
              </button>
            ))}
          </div>
          <div className="place-list">
            {places.map((place) => (
              <button type="button" key={place.name} className={selected.name === place.name ? "is-active" : ""} onClick={() => setSelectedName(place.name)}>
                {place.name}<sup>{place.media.length}</sup>
              </button>
            ))}
          </div>
        </motion.aside>
      )}
    </section>
  );
}

function hexToHue(hex: string) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  let hue = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
  hue *= 60;
  return hue < 0 ? hue + 360 : hue;
}

function SpectrumView({ items, onOpen }: { items: MediaItem[]; onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const moods = ["全部", "宁静", "城市", "自然", "霓虹", "孤独", "热烈"];
  const [mood, setMood] = useState("全部");
  const [hue, setHue] = useState(205);
  const [colorActive, setColorActive] = useState(false);
  const photos = useMemo(() => items.filter((item) => item.type === "photo"), [items]);
  const filtered = useMemo(() => photos.filter((item) => {
    const moodMatch = mood === "全部" || item.moods.includes(mood);
    if (!colorActive) return moodMatch;
    const itemHue = hexToHue(item.palette[1]);
    const distance = Math.min(Math.abs(itemHue - hue), 360 - Math.abs(itemHue - hue));
    return moodMatch && distance < 70;
  }), [mood, hue, colorActive, photos]);
  const visible = filtered.length ? filtered : photos.filter((item) => mood === "全部" || item.moods.includes(mood));

  return (
    <section className="spectrum-content" style={{ "--spectrum-hue": hue } as React.CSSProperties}>
      <div className="spectrum-controls">
        <div className="spectrum-copy"><span>CHROMATIC INDEX</span><p>颜色并不描述照片，<br />它只是另一种抵达方式。</p></div>
        <label className="hue-control">
          <span>HUE / {String(Math.round(hue)).padStart(3, "0")}°</span>
          <input type="range" min="0" max="360" value={hue} onChange={(event) => { setHue(Number(event.target.value)); setColorActive(true); }} aria-label="色相选择" />
          <i style={{ left: `${(hue / 360) * 100}%` }} />
        </label>
        <div className="mood-filter">
          {moods.map((item) => <button type="button" key={item} className={mood === item ? "is-active" : ""} onClick={() => setMood(item)}>{item}</button>)}
          {colorActive && <button type="button" onClick={() => setColorActive(false)}>清除颜色 ×</button>}
        </div>
      </div>
      <motion.div layout className="spectrum-grid">
        <AnimatePresence mode="popLayout">
          {visible.slice(0, 18).map((item, index) => (
            <motion.button
              layout
              key={item.id}
              type="button"
              className={index % 5 === 0 ? "spectrum-card is-large" : "spectrum-card"}
              onClick={() => onOpen(item, visible)}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
            >
              <MediaVisual item={item} />
              <span>{item.title}<i style={{ background: item.palette[1] }} /></span>
            </motion.button>
          ))}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}

function dateHash(value: string) {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) result = (result * 31 + value.charCodeAt(index)) >>> 0;
  return result;
}

function PostcardView({ items }: { items: MediaItem[] }) {
  const photoMedia = useMemo(() => items.filter((item) => item.type === "photo"), [items]);
  const [index, setIndex] = useState(() => dateHash(new Date().toLocaleDateString("zh-CN")) % Math.max(1, photoMedia.length));
  const [flipped, setFlipped] = useState(false);
  const item = photoMedia[index % Math.max(1, photoMedia.length)] ?? fallbackMedia[0];

  const shuffle = () => {
    setFlipped(false);
    setIndex((current) => (current + 7) % photoMedia.length);
  };

  return (
    <section className="postcard-content">
      <div className="postcard-copy">
        <span>DAILY EDITION · {new Date().getFullYear()}</span>
        <h2>今天，<br />只看这一张。</h2>
        <p>它会在零点以后更换。<br />也可以跳过今天，再抽一次。</p>
        <div className="postcard-actions">
          <button type="button" onClick={() => setFlipped((value) => !value)}>{flipped ? "查看正面" : "翻到背面"} ↗</button>
          <button type="button" onClick={shuffle}>再抽一张 ↻</button>
        </div>
      </div>
      <div className="postcard-stage">
        <button type="button" className={flipped ? "postcard is-flipped" : "postcard"} onClick={() => setFlipped((value) => !value)} aria-label="翻转今日明信片" data-testid="postcard-card">
          <span className="postcard__face postcard__front">
            <MediaVisual item={item} eager />
            <i className="postcard__stamp">M / F<br />{item.date.slice(0, 4)}</i>
            <em>{item.place}</em>
          </span>
          <span className="postcard__face postcard__back">
            <span className="postcard__line">MIZUSAWA / FRAME — DAILY ARCHIVE</span>
            <strong>{item.title}</strong>
            <p>{item.place}<br />{displayDate(item)}</p>
            <dl>
              <div><dt>CAMERA</dt><dd>{item.exif.camera}</dd></div>
              <div><dt>LENS</dt><dd>{item.exif.lens}</dd></div>
              <div><dt>EXPOSURE</dt><dd>{item.exif.aperture} · {item.exif.shutter} · {item.exif.iso}</dd></div>
            </dl>
            <span className="postcard__palette">{item.palette.map((color) => <i key={color} style={{ background: color }} />)}</span>
            <span className="postcard__address"><i /><i /><i /></span>
          </span>
        </button>
        <p>{String(index + 1).padStart(2, "0")} / {String(photoMedia.length).padStart(2, "0")} · CLICK TO FLIP</p>
      </div>
    </section>
  );
}

export function Lightbox({ item, items, viewer, databaseAvailable, onClose, onChange, onReact, onLogin }: { item: MediaItem; items: MediaItem[]; viewer: ArchiveViewer; databaseAvailable: boolean; onClose: () => void; onChange: (item: MediaItem) => void; onReact: (item: MediaItem, patch: { rating?: number | null; favorite?: boolean }) => void; onLogin: () => void }) {
  const touchStart = useRef<number | null>(null);
  const index = items.findIndex((entry) => entry.id === item.id);
  const move = useCallback((direction: number) => {
    const next = (index + direction + items.length) % items.length;
    onChange(items[next]);
  }, [index, items, onChange]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") move(1);
      if (event.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [move, onClose]);

  useEffect(() => () => {
    if (item.type === "video") dispatchAudioEvent("archive-video-stop");
  }, [item.type]);

  const endSwipe = (event: ReactPointerEvent) => {
    if (touchStart.current === null) return;
    const delta = event.clientX - touchStart.current;
    if (Math.abs(delta) > 50) move(delta < 0 ? 1 : -1);
    touchStart.current = null;
  };

  return (
    <motion.div className="lightbox" role="dialog" aria-modal="true" aria-label={item.title} onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="关闭作品">CLOSE ×</button>
      <ShareButton item={item} className="lightbox__share" />
      <div className="lightbox__stage" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => { touchStart.current = event.clientX; }} onPointerUp={endSwipe}>
        <AnimatePresence mode="wait">
          <motion.div key={item.id} className="lightbox__visual" initial={{ opacity: 0, scale: 0.94, filter: "blur(8px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 1.025, filter: "blur(5px)" }} transition={{ type: "spring", stiffness: 170, damping: 22 }}>
            {item.type === "video" ? <MediaVisual item={item} controls /> : <img src={item.src} width={item.width} height={item.height} alt={item.title} />}
          </motion.div>
        </AnimatePresence>
        <button type="button" className="lightbox__prev" onClick={() => move(-1)} aria-label="上一张">←</button>
        <button type="button" className="lightbox__next" onClick={() => move(1)} aria-label="下一张">→</button>
      </div>
      <aside className="lightbox__info" onClick={(event) => event.stopPropagation()}>
        <span>{String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span>
        <h2>{item.title}</h2>
        <p>{item.place}<br />{displayDate(item)}</p>
        <div className="lightbox__reaction">
          <span>{item.interaction.average ? `${item.interaction.average} / 5` : "尚无评分"} · {item.interaction.ratingCount} 人</span>
          <div className="star-rating" aria-label="为作品评分">
            {[1, 2, 3, 4, 5].map((rating) => <button type="button" key={rating} disabled={!databaseAvailable} aria-label={`${rating} 星`} className={(item.interaction.viewerRating ?? 0) >= rating ? "is-active" : ""} onClick={() => {
              if (!viewer.signedIn) onLogin();
              else onReact(item, { rating: item.interaction.viewerRating === rating ? null : rating });
            }}>★</button>)}
          </div>
          <button type="button" disabled={!databaseAvailable} className={item.interaction.viewerFavorite ? "favorite-button is-active" : "favorite-button"} onClick={() => {
            if (!viewer.signedIn) onLogin();
            else onReact(item, { favorite: !item.interaction.viewerFavorite });
          }}>{item.interaction.viewerFavorite ? "♥ 已收藏" : "♡ 收藏作品"}<small>{item.interaction.favoriteCount}</small></button>
          {!databaseAvailable && <em>互动存储暂时离线</em>}
        </div>
        <dl>
          <div><dt>CAMERA</dt><dd>{item.exif.camera}</dd></div>
          <div><dt>LENS</dt><dd>{item.exif.lens}</dd></div>
          <div><dt>FOCAL</dt><dd>{item.exif.focalLength}</dd></div>
          <div><dt>EXPOSURE</dt><dd>{item.exif.aperture} · {item.exif.shutter}</dd></div>
          <div><dt>SENSITIVITY</dt><dd>{item.exif.iso}</dd></div>
        </dl>
        <div className="lightbox__palette">{item.palette.map((color) => <i key={color} style={{ background: color }} title={color} />)}</div>
      </aside>
    </motion.div>
  );
}

export default function PhotographyExperience({ initialArchive }: { initialArchive: ArchivePayload }) {
  const [archive, setArchive] = useState(initialArchive);
  const [view, setView] = useState<ViewId>("home");
  const [transitioning, setTransitioning] = useState(false);
  const [transitionPoint, setTransitionPoint] = useState<TransitionPoint>({ x: 0, y: 0, size: 0 });
  const [revealingView, setRevealingView] = useState<ViewId | null>(null);
  const [transitionHeight, setTransitionHeight] = useState(0);
  const [activeMedia, setActiveMedia] = useState<MediaItem | null>(null);
  const [lightboxItems, setLightboxItems] = useState<MediaItem[]>(initialArchive.items.filter((item) => item.status === "published"));
  const [managerOpen, setManagerOpen] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const lastPointerRef = useRef({ x: 0, y: 0, at: 0 });
  const transitionTimersRef = useRef<number[]>([]);
  const publicItems = useMemo(() => archive.items.filter((item) => item.origin === "bundled" || item.status === "published"), [archive.items]);
  const activeResolved = activeMedia ? archive.items.find((item) => item.id === activeMedia.id) ?? activeMedia : null;
  const resolvedLightboxItems = useMemo(() => lightboxItems.map((item) => archive.items.find((entry) => entry.id === item.id) ?? item).filter((item) => item.origin === "bundled" || item.status === "published"), [archive.items, lightboxItems]);

  useEffect(() => () => {
    transitionTimersRef.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    const onLocation = () => {
      const match = /^\/work\/([^/]+)$/.exec(window.location.pathname);
      if (match) {
        const found = publicItems.find((item) => item.id === decodeURIComponent(match[1]));
        if (found) setActiveMedia(found);
        return;
      }
      setActiveMedia(null);
      setView(viewFromHash());
    };
    const initial = window.setTimeout(onLocation, 0);
    window.addEventListener("hashchange", onLocation);
    window.addEventListener("popstate", onLocation);
    return () => {
      window.clearTimeout(initial);
      window.removeEventListener("hashchange", onLocation);
      window.removeEventListener("popstate", onLocation);
    };
  }, [publicItems]);

  const navigate = (next: ViewId) => {
    if (next === view || transitioning) return;
    if (next !== "home") warmViewAssets(next, publicItems);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView(next);
      if (next === "home") history.pushState(null, "", window.location.pathname);
      else history.pushState(null, "", `#${next}`);
      const root = document.documentElement;
      const previousScrollBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.requestAnimationFrame(() => { root.style.scrollBehavior = previousScrollBehavior; });
      return;
    }
    const recentPointer = Date.now() - lastPointerRef.current.at < 1400;
    const origin = recentPointer
      ? { x: lastPointerRef.current.x, y: lastPointerRef.current.y }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const farthestX = Math.max(origin.x, window.innerWidth - origin.x);
    const farthestY = Math.max(origin.y, window.innerHeight - origin.y);
    setTransitionPoint({
      ...origin,
      size: Math.hypot(farthestX, farthestY) * 2.08,
    });
    setTransitionHeight(Math.max(document.documentElement.scrollHeight, window.innerHeight));
    setTransitioning(true);
    const revealTimer = window.setTimeout(() => {
      setRevealingView(next);
      setView(next);
      if (next === "home") history.pushState(null, "", window.location.pathname);
      else history.pushState(null, "", `#${next}`);
    }, 180);
    const settleTimer = window.setTimeout(() => {
      const root = document.documentElement;
      const previousScrollBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.requestAnimationFrame(() => {
        setRevealingView(null);
        setTransitioning(false);
        setTransitionHeight(0);
        transitionTimersRef.current = [];
        window.requestAnimationFrame(() => { root.style.scrollBehavior = previousScrollBehavior; });
      });
    }, 3820);
    transitionTimersRef.current = [revealTimer, settleTimer];
  };

  const openMedia = (item: MediaItem, collection: MediaItem[]) => {
    setLightboxItems(collection);
    const returnUrl = window.location.pathname + window.location.search + window.location.hash;
    window.history.pushState({ archiveWork: true, returnUrl }, "", `/work/${encodeURIComponent(item.id)}`);
    setActiveMedia(item);
  };

  const changeMedia = (item: MediaItem) => {
    window.history.replaceState({ ...window.history.state, archiveWork: true }, "", `/work/${encodeURIComponent(item.id)}`);
    setActiveMedia(item);
  };

  const closeMedia = () => {
    if (window.history.state?.archiveWork) window.history.back();
    else {
      window.history.replaceState(null, "", "/#gallery");
      setActiveMedia(null);
      setView("gallery");
    }
  };

  const refreshArchive = useCallback(async () => {
    const response = await fetch("/api/archive", { cache: "no-store" });
    if (!response.ok) throw new Error("无法刷新作品目录");
    setArchive(await response.json() as ArchivePayload);
  }, []);

  const reactToMedia = useCallback(async (item: MediaItem, patch: { rating?: number | null; favorite?: boolean }) => {
    const previous = item.interaction;
    const optimistic = optimisticInteraction(previous, patch);
    const update = (interaction: InteractionSummary) => {
      setArchive((current) => ({ ...current, items: current.items.map((entry) => entry.id === item.id ? { ...entry, interaction } : entry) }));
      setActiveMedia((current) => current?.id === item.id ? { ...current, interaction } : current);
    };
    update(optimistic);
    try {
      const response = await fetch("/api/media/" + encodeURIComponent(item.id) + "/reaction", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "互动保存失败");
      update(result.interaction as InteractionSummary);
    } catch (error) {
      update(previous);
      setNotice(error instanceof Error ? error.message : "互动保存失败");
      window.setTimeout(() => setNotice(""), 2600);
    }
  }, []);

  const rememberPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    lastPointerRef.current = { x: event.clientX, y: event.clientY, at: Date.now() };
  };

  const moveCursor = (event: ReactPointerEvent<HTMLDivElement>) => {
    rememberPointer(event);
    if (!cursorRef.current || event.pointerType === "touch") return;
    cursorRef.current.style.transform = `translate3d(${event.clientX - 21}px, ${event.clientY - 21}px, 0)`;
    cursorRef.current.dataset.visible = "true";
  };

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="archive" onPointerDown={rememberPointer} onPointerMove={moveCursor} onPointerLeave={() => { if (cursorRef.current) cursorRef.current.dataset.visible = "false"; }}>
        <LiquidAtmosphere />
        <div className="cursor-orbit" ref={cursorRef} aria-hidden="true"><i /></div>
        <div
          className={`archive__surface${transitioning ? " is-transitioning" : ""}`}
          style={{
            "--drop-x": transitionPoint.x + "px",
            "--drop-y": transitionPoint.y + "px",
            "--reveal-radius": transitionPoint.size / 2 + 2 + "px",
            "--transition-height": transitionHeight + "px",
          } as CSSProperties}
        >
          <AnimatePresence mode="popLayout">
            {view === "home" ? (
              <motion.div
                key="home"
                className={`archive__page${revealingView === "home" ? " archive__page--incoming" : ""}`}
                initial={revealingView === "home" ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: transitioning ? { delay: 3.25, duration: 0.12 } : { duration: 0.3 } }}
              >
                <Home items={publicItems} onNavigate={(next) => navigate(next)} />
              </motion.div>
            ) : (
              <motion.div
                key={view}
                className={`archive__page${revealingView === view ? " archive__page--incoming" : ""}`}
                initial={revealingView === view ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: transitioning ? { delay: 3.25, duration: 0.12 } : { duration: 0.3 } }}
              >
                <ViewShell view={view} onBack={() => navigate("home")}>
                  {view === "gallery" && <GalleryView items={publicItems} series={archive.series} viewer={archive.viewer} onOpen={openMedia} onLogin={() => setIdentityOpen(true)} />}
                  {view === "timeline" && <TimelineView items={publicItems} onOpen={openMedia} />}
                  {view === "atlas" && <AtlasView items={publicItems} onOpen={openMedia} />}
                  {view === "spectrum" && <SpectrumView items={publicItems} onOpen={openMedia} />}
                  {view === "postcard" && <PostcardView items={publicItems} />}
                </ViewShell>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <WaterTransition visible={transitioning} point={transitionPoint} />
        {archive.viewer.isOwner ? (
          <button type="button" className="studio-dock" onClick={() => setManagerOpen(true)}><span>＋</span> ADD FRAME</button>
        ) : (
          <button
            type="button"
            className="studio-dock studio-dock--signin"
            onClick={() => setIdentityOpen(true)}
          >
            <span>↗</span> {archive.viewer.signedIn ? "ACCOUNT" : "LOGIN"}
          </button>
        )}
        {archive.viewer.isOwner && <button type="button" className="account-dock" onClick={() => setIdentityOpen(true)}>ACCOUNT ↗</button>}
        {!archive.databaseAvailable && <div className="database-notice">ARCHIVE READ-ONLY · 数据库暂时离线</div>}
        {notice && <div className="toast" role="status">{notice}</div>}
        <AnimatePresence>
          {activeResolved && <Lightbox item={activeResolved} items={resolvedLightboxItems} viewer={archive.viewer} databaseAvailable={archive.databaseAvailable} onClose={closeMedia} onChange={changeMedia} onReact={reactToMedia} onLogin={() => setIdentityOpen(true)} />}
        </AnimatePresence>
        <ArchiveManager open={managerOpen} items={archive.items} series={archive.series} onClose={() => setManagerOpen(false)} onChanged={refreshArchive} />
        <IdentityDialog open={identityOpen} viewer={archive.viewer} onClose={() => setIdentityOpen(false)} />
      </div>
    </MotionConfig>
  );
}
