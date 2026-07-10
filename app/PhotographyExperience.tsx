"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent } from "react";
import { chapters, getMediaById, homeEntries, media, photoMedia, places, type MediaItem, type ViewId } from "./data/media";

const VIEW_LABELS: Record<Exclude<ViewId, "home">, { eyebrow: string; title: string; note: string }> = {
  gallery: { eyebrow: "02 / GALLERY", title: "摄影展厅", note: "被选择的三十个瞬间" },
  timeline: { eyebrow: "01 / YEAR IN FRAMES", title: "年度胶片", note: "2025.06 — 2026.03" },
  atlas: { eyebrow: "03 / PHOTO ATLAS", title: "摄影足迹", note: "从地点重新打开记忆" },
  spectrum: { eyebrow: "04 / SPECTRUM", title: "色彩漫游", note: "按色彩与情绪探索" },
  postcard: { eyebrow: "05 / POSTCARD", title: "今日明信片", note: "一天，一张照片" },
};

function viewFromHash(): ViewId {
  if (typeof window === "undefined") return "home";
  const value = window.location.hash.replace("#", "") as ViewId;
  return ["gallery", "timeline", "atlas", "spectrum", "postcard"].includes(value) ? value : "home";
}

function MediaVisual({ item, eager = false, className = "" }: { item: MediaItem; eager?: boolean; className?: string }) {
  if (item.type === "video") {
    return (
      <video
        className={className}
        src={item.src}
        poster={item.poster}
        muted
        loop
        playsInline
        preload="none"
        onMouseEnter={(event) => void event.currentTarget.play().catch(() => undefined)}
        onMouseLeave={(event) => {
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
      draggable={false}
    />
  );
}

function MediaCard({ item, onOpen, index = 0 }: { item: MediaItem; onOpen: (item: MediaItem) => void; index?: number }) {
  return (
    <motion.button
      layout
      type="button"
      className="media-card"
      onClick={() => onOpen(item)}
      aria-label={`打开作品：${item.title}`}
      data-testid={`media-${item.id}`}
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.035, duration: 0.55 }}
    >
      <span className="media-card__visual" style={{ backgroundImage: item.blur ? `url(${item.blur})` : undefined }}>
        <MediaVisual item={item} />
      </span>
      <span className="media-card__veil" />
      <span className="media-card__meta">
        <span>{item.place}</span>
        <span>{item.type === "video" ? "PLAY 10s" : item.date.replaceAll("-", ".")}</span>
      </span>
      {item.type === "video" && <span className="play-mark" aria-hidden="true">▶</span>}
    </motion.button>
  );
}

function TransitionCurtain({ visible, label }: { visible: boolean; label: string }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div className="transition-curtain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="transition-curtain__bars" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((bar) => (
              <motion.span
                key={bar}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                exit={{ scaleY: 0 }}
                transition={{ duration: 0.46, delay: bar * 0.035, ease: [0.76, 0, 0.24, 1] }}
              />
            ))}
          </div>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
            {label}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Home({ onNavigate }: { onNavigate: (view: Exclude<ViewId, "home">) => void }) {
  const [active, setActive] = useState(homeEntries[0]);
  const hero = getMediaById(active.mediaId);

  return (
    <motion.main className="home" key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <AnimatePresence mode="popLayout">
        <motion.div
          key={hero.id}
          className="home__image"
          initial={{ opacity: 0, scale: 1.07, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 1.025 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <MediaVisual item={hero} eager />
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
          <span>2025—2026 / CN</span>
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
            onMouseEnter={() => setActive(entry)}
            onFocus={() => setActive(entry)}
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
        <span>SHANGHAI · JIUJIANG · TOKYO · JEJU</span>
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
      initial={{ opacity: 0, scale: 1.018 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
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

function GalleryView({ onOpen }: { onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const filters = ["全部", "照片", "视频", "城市", "自然", "夜色", "旅行"];
  const [filter, setFilter] = useState("全部");
  const filtered = useMemo(() => {
    if (filter === "全部") return media;
    if (filter === "照片") return media.filter((item) => item.type === "photo");
    if (filter === "视频") return media.filter((item) => item.type === "video");
    return media.filter((item) => item.categories.includes(filter));
  }, [filter]);

  return (
    <section className="gallery-content">
      <div className="filter-row" aria-label="作品筛选">
        {filters.map((item) => (
          <button type="button" key={item} className={filter === item ? "is-active" : ""} onClick={() => setFilter(item)}>
            {item}<sup>{item === "全部" ? media.length : item === "照片" ? photoMedia.length : item === "视频" ? media.length - photoMedia.length : media.filter((entry) => entry.categories.includes(item)).length}</sup>
          </button>
        ))}
      </div>
      <motion.div layout className="masonry" data-testid="gallery-grid">
        <AnimatePresence mode="popLayout">
          {filtered.map((item, index) => <MediaCard key={item.id} item={item} index={index} onOpen={(selected) => onOpen(selected, filtered)} />)}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}

function TimelineView({ onOpen }: { onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (!timelineRef.current || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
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
          <article className="timeline-chapter" key={chapter.key}>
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
                    {item.type === "video" && <i className="play-mark">▶</i>}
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

function AtlasView({ onOpen }: { onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const mapNode = useRef<HTMLDivElement>(null);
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
  }, []);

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

function SpectrumView({ onOpen }: { onOpen: (item: MediaItem, collection: MediaItem[]) => void }) {
  const moods = ["全部", "宁静", "城市", "自然", "霓虹", "孤独", "热烈"];
  const [mood, setMood] = useState("全部");
  const [hue, setHue] = useState(205);
  const [colorActive, setColorActive] = useState(false);
  const filtered = useMemo(() => media.filter((item) => {
    const moodMatch = mood === "全部" || item.moods.includes(mood);
    if (!colorActive) return moodMatch;
    const itemHue = hexToHue(item.palette[1]);
    const distance = Math.min(Math.abs(itemHue - hue), 360 - Math.abs(itemHue - hue));
    return moodMatch && distance < 70;
  }), [mood, hue, colorActive]);
  const visible = filtered.length ? filtered : media.filter((item) => mood === "全部" || item.moods.includes(mood));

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

function PostcardView() {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    setIndex(dateHash(new Date().toLocaleDateString("zh-CN")) % photoMedia.length);
  }, []);
  const item = photoMedia[index % photoMedia.length];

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
            <p>{item.place}<br />{item.date.replaceAll("-", ".")}</p>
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

function Lightbox({ item, items, onClose, onChange }: { item: MediaItem; items: MediaItem[]; onClose: () => void; onChange: (item: MediaItem) => void }) {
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

  const endSwipe = (event: ReactPointerEvent) => {
    if (touchStart.current === null) return;
    const delta = event.clientX - touchStart.current;
    if (Math.abs(delta) > 50) move(delta < 0 ? 1 : -1);
    touchStart.current = null;
  };

  return (
    <motion.div className="lightbox" role="dialog" aria-modal="true" aria-label={item.title} onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" className="lightbox__close" onClick={onClose} aria-label="关闭作品">CLOSE ×</button>
      <div className="lightbox__stage" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => { touchStart.current = event.clientX; }} onPointerUp={endSwipe}>
        <AnimatePresence mode="wait">
          <motion.div key={item.id} className="lightbox__visual" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.01 }}>
            {item.type === "video" ? <video src={item.src} poster={item.poster} controls autoPlay playsInline /> : <img src={item.src} width={item.width} height={item.height} alt={item.title} />}
          </motion.div>
        </AnimatePresence>
        <button type="button" className="lightbox__prev" onClick={() => move(-1)} aria-label="上一张">←</button>
        <button type="button" className="lightbox__next" onClick={() => move(1)} aria-label="下一张">→</button>
      </div>
      <aside className="lightbox__info" onClick={(event) => event.stopPropagation()}>
        <span>{String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span>
        <h2>{item.title}</h2>
        <p>{item.place}<br />{item.date.replaceAll("-", ".")}</p>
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

export default function PhotographyExperience() {
  const [view, setView] = useState<ViewId>("home");
  const [transitioning, setTransitioning] = useState(false);
  const [transitionLabel, setTransitionLabel] = useState("ENTER ARCHIVE");
  const [activeMedia, setActiveMedia] = useState<MediaItem | null>(null);
  const [lightboxItems, setLightboxItems] = useState<MediaItem[]>(media);
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setView(viewFromHash());
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = (next: ViewId) => {
    if (next === view || transitioning) return;
    const label = next === "home" ? "RETURN TO INDEX" : VIEW_LABELS[next].eyebrow;
    setTransitionLabel(label);
    setTransitioning(true);
    window.setTimeout(() => {
      setView(next);
      if (next === "home") history.pushState(null, "", window.location.pathname);
      else history.pushState(null, "", `#${next}`);
      window.scrollTo({ top: 0 });
    }, 360);
    window.setTimeout(() => setTransitioning(false), 820);
  };

  const openMedia = (item: MediaItem, collection: MediaItem[]) => {
    setLightboxItems(collection);
    setActiveMedia(item);
  };

  const moveCursor = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!cursorRef.current || event.pointerType === "touch") return;
    cursorRef.current.style.transform = `translate3d(${event.clientX - 21}px, ${event.clientY - 21}px, 0)`;
    cursorRef.current.dataset.visible = "true";
  };

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} className="archive" onPointerMove={moveCursor} onPointerLeave={() => { if (cursorRef.current) cursorRef.current.dataset.visible = "false"; }}>
        <div className="cursor-orbit" ref={cursorRef} aria-hidden="true"><i /></div>
        <AnimatePresence mode="wait">
          {view === "home" ? (
            <Home onNavigate={(next) => navigate(next)} />
          ) : (
            <ViewShell view={view} onBack={() => navigate("home")}>
              {view === "gallery" && <GalleryView onOpen={openMedia} />}
              {view === "timeline" && <TimelineView onOpen={openMedia} />}
              {view === "atlas" && <AtlasView onOpen={openMedia} />}
              {view === "spectrum" && <SpectrumView onOpen={openMedia} />}
              {view === "postcard" && <PostcardView />}
            </ViewShell>
          )}
        </AnimatePresence>
        <TransitionCurtain visible={transitioning} label={transitionLabel} />
        <AnimatePresence>
          {activeMedia && <Lightbox item={activeMedia} items={lightboxItems} onClose={() => setActiveMedia(null)} onChange={setActiveMedia} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
