"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { MediaItem, SeriesItem } from "./data/media";
import { CATEGORIES, MOODS, PHOTO_MAX_BYTES, PHOTO_TYPES, VIDEO_MAX_BYTES, VIDEO_TYPES } from "./lib/media-validation";

type Props = {
  open: boolean;
  items: MediaItem[];
  series: SeriesItem[];
  onClose: () => void;
  onChanged: () => Promise<void>;
};

type FormState = {
  title: string;
  date: string;
  album: string;
  place: string;
  longitude: string;
  latitude: string;
  categories: string[];
  moods: string[];
};

type ProcessedMedia = {
  preview640: Blob;
  preview1280: Blob;
  blur: Blob;
  width: number;
  height: number;
  duration?: number;
  palette: string[];
  exif: Record<string, string>;
};

type UploadTarget = {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
};

const initialForm = (album = "霓虹以东"): FormState => ({
  title: "",
  date: new Date().toISOString().slice(0, 10),
  album,
  place: "",
  longitude: "121.4737",
  latitude: "31.2304",
  categories: ["旅行"],
  moods: ["宁静"],
});

type Coordinates = [number, number];

const DEFAULT_COORDINATES: Coordinates = [121.4737, 31.2304];

function parsedCoordinates(longitude: string, latitude: string): Coordinates | null {
  const nextLongitude = Number(longitude);
  const nextLatitude = Number(latitude);
  if (!Number.isFinite(nextLongitude) || !Number.isFinite(nextLatitude)) return null;
  if (nextLongitude < -180 || nextLongitude > 180 || nextLatitude < -90 || nextLatitude > 90) return null;
  return [nextLongitude, nextLatitude];
}

function normalizedCoordinates(longitude: number, latitude: number): Coordinates {
  const wrappedLongitude = ((longitude + 540) % 360) - 180;
  return [wrappedLongitude, Math.max(-85.051129, Math.min(85.051129, latitude))];
}

function LocationPicker({ longitude, latitude, onChange }: {
  longitude: string;
  latitude: string;
  onChange: (coordinates: Coordinates) => void;
}) {
  const mapNode = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const markerRef = useRef<import("maplibre-gl").Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const initialCoordinatesRef = useRef(parsedCoordinates(longitude, latitude) ?? DEFAULT_COORDINATES);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    let disposed = false;
    let map: import("maplibre-gl").Map | null = null;
    let marker: import("maplibre-gl").Marker | null = null;

    const start = async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (disposed || !mapNode.current) return;
        const initial = initialCoordinatesRef.current;
        map = new maplibre.Map({
          container: mapNode.current,
          style: "https://tiles.openfreemap.org/styles/dark",
          center: initial,
          zoom: 10.5,
          attributionControl: false,
          maxPitch: 0,
        });
        mapRef.current = map;
        marker = new maplibre.Marker({ color: "#d7ff46", draggable: true })
          .setLngLat(initial)
          .addTo(map);
        markerRef.current = marker;

        const select = (longitudeValue: number, latitudeValue: number) => {
          const next = normalizedCoordinates(longitudeValue, latitudeValue);
          marker?.setLngLat(next);
          onChangeRef.current(next);
        };

        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right");
        map.addControl(new maplibre.AttributionControl({ compact: true }), "bottom-left");
        map.on("click", (event) => select(event.lngLat.lng, event.lngLat.lat));
        marker.on("dragend", () => {
          const next = marker?.getLngLat();
          if (next) select(next.lng, next.lat);
        });
        map.on("load", () => {
          if (disposed || !map) return;
          map.resize();
          map.getCanvas().style.cursor = "crosshair";
          setFailed(false);
          setReady(true);
        });
        map.on("error", () => {
          if (!map?.isStyleLoaded()) setFailed(true);
        });
      } catch {
        if (!disposed) setFailed(true);
      }
    };

    void start();
    return () => {
      disposed = true;
      marker?.remove();
      map?.remove();
      markerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const coordinates = parsedCoordinates(longitude, latitude);
    if (!coordinates || !markerRef.current) return;
    markerRef.current.setLngLat(coordinates);
  }, [longitude, latitude]);

  const coordinates = parsedCoordinates(longitude, latitude);
  const recenter = () => {
    if (!coordinates || !mapRef.current) return;
    mapRef.current.easeTo({ center: coordinates, zoom: Math.max(mapRef.current.getZoom(), 10.5), duration: 500 });
  };

  return (
    <div className="location-picker" aria-label="在地图中选择拍摄位置">
      <div className="location-picker__map" ref={mapNode} />
      <p className="location-picker__hint">点击地图放置标记 · 拖动标记微调</p>
      {!ready && !failed && <p className="location-picker__status">地图加载中…</p>}
      {failed && <p className="location-picker__status is-error">地图暂时无法加载，可继续手动输入坐标</p>}
      {coordinates && (
        <button type="button" className="location-picker__readout" onClick={recenter} aria-label="重新定位到当前标记">
          <span>{coordinates[1].toFixed(6)}°</span>
          <span>{coordinates[0].toFixed(6)}°</span>
        </button>
      )}
    </div>
  );
}

function canvasBlob(canvas: HTMLCanvasElement, quality = 0.84): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error("无法生成预览图")),
    "image/webp",
    quality,
  ));
}

function resizedCanvas(source: CanvasImageSource, sourceWidth: number, sourceHeight: number, maximumWidth: number) {
  const width = Math.max(1, Math.min(maximumWidth, sourceWidth));
  const height = Math.max(1, Math.round(sourceHeight * width / sourceWidth));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d", { alpha: false })?.drawImage(source, 0, 0, width, height);
  return canvas;
}

function colorPalette(source: CanvasImageSource) {
  const canvas = document.createElement("canvas");
  canvas.width = 24;
  canvas.height = 24;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return ["#1b1b1b", "#777777", "#d8d8d8"];
  context.drawImage(source, 0, 0, 24, 24);
  const data = context.getImageData(0, 0, 24, 24).data;
  let red = 0; let green = 0; let blue = 0; let count = 0;
  for (let index = 0; index < data.length; index += 16) {
    if (data[index + 3] < 128) continue;
    red += data[index]; green += data[index + 1]; blue += data[index + 2]; count += 1;
  }
  const channel = (value: number, offset: number) => Math.max(0, Math.min(255, Math.round(value / Math.max(1, count) + offset))).toString(16).padStart(2, "0");
  const color = (offset: number) => "#" + channel(red, offset) + channel(green, offset) + channel(blue, offset);
  return [color(-44), color(0), color(52)];
}

async function photoExif(file: File): Promise<Record<string, string>> {
  try {
    const exifr = await import("exifr");
    const parsed = await exifr.parse(file, ["Make", "Model", "LensModel", "FNumber", "ExposureTime", "ISO", "FocalLength"]);
    const exposure = parsed?.ExposureTime;
    return {
      camera: [parsed?.Make, parsed?.Model].filter(Boolean).join(" ") || "MIZUSAWA ARCHIVE",
      lens: parsed?.LensModel || "—",
      focalLength: parsed?.FocalLength ? Math.round(parsed.FocalLength) + " mm" : "—",
      aperture: parsed?.FNumber ? "f/" + Number(parsed.FNumber).toFixed(1) : "—",
      shutter: exposure ? (exposure < 1 ? "1/" + Math.round(1 / exposure) + " s" : exposure + " s") : "—",
      iso: parsed?.ISO ? "ISO " + parsed.ISO : "—",
    };
  } catch {
    return { camera: "MIZUSAWA ARCHIVE", lens: "—", focalLength: "—", aperture: "—", shutter: "—", iso: "—" };
  }
}

async function videoMetadata(file: File): Promise<{ width: number; height: number; duration: number }> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("浏览器无法读取这个视频"));
    });
    return { width: video.videoWidth, height: video.videoHeight, duration: video.duration };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function videoFrame(file: File, time: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => { video.currentTime = Math.min(Math.max(0, time), Math.max(0, video.duration - 0.05)); };
      video.onseeked = () => resolve();
      video.onerror = () => reject(new Error("无法截取视频封面"));
    });
    return resizedCanvas(video, video.videoWidth, video.videoHeight, 1600);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function derivedAssets(file: File, type: "photo" | "video", coverTime: number, existingFrame?: Blob | null): Promise<ProcessedMedia> {
  let source: ImageBitmap;
  let intrinsicWidth: number;
  let intrinsicHeight: number;
  let duration: number | undefined;
  let exif: Record<string, string>;
  if (type === "photo") {
    source = await createImageBitmap(file);
    intrinsicWidth = source.width;
    intrinsicHeight = source.height;
    exif = await photoExif(file);
  } else {
    const details = await videoMetadata(file);
    intrinsicWidth = details.width;
    intrinsicHeight = details.height;
    duration = details.duration;
    const frame = existingFrame ? await createImageBitmap(existingFrame) : await createImageBitmap(await canvasBlob(await videoFrame(file, coverTime), 0.9));
    source = frame;
    exif = { camera: "VIDEO ARCHIVE", lens: "—", focalLength: "—", aperture: "—", shutter: "—", iso: "—" };
  }
  const preview640Canvas = resizedCanvas(source, source.width, source.height, 640);
  const preview1280Canvas = resizedCanvas(source, source.width, source.height, 1280);
  const blurCanvas = resizedCanvas(source, source.width, source.height, 32);
  const palette = colorPalette(source);
  source.close();
  return {
    preview640: await canvasBlob(preview640Canvas, 0.8),
    preview1280: await canvasBlob(preview1280Canvas, 0.86),
    blur: await canvasBlob(blurCanvas, 0.45),
    width: intrinsicWidth,
    height: intrinsicHeight,
    duration,
    palette,
    exif,
  };
}

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

type SeriesFormState = {
  title: string;
  slug: string;
  description: string;
  coverMediaId: string;
  sortOrder: string;
  status: "draft" | "published";
};

const emptySeriesForm = (order: number): SeriesFormState => ({
  title: "",
  slug: `new-series-${order}`,
  description: "",
  coverMediaId: "",
  sortOrder: String(order * 10),
  status: "draft",
});

export default function ArchiveManager({ open, items, series, onClose, onChanged }: Props) {
  const uploaded = useMemo(() => items.filter((item) => item.origin === "upload"), [items]);
  const [tab, setTab] = useState<"add" | "manage" | "series">("add");
  const [form, setForm] = useState<FormState>(() => initialForm(series[0]?.albumKey));
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [frame, setFrame] = useState<Blob | null>(null);
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState(0);
  const [coverTime, setCoverTime] = useState(0.25);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [editingSeries, setEditingSeries] = useState<SeriesItem | null>(null);
  const [seriesForm, setSeriesForm] = useState<SeriesFormState>(() => emptySeriesForm(series.length + 1));

  const type = file?.type.startsWith("video/") ? "video" : "photo";

  useEffect(() => () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    if (frameUrl) URL.revokeObjectURL(frameUrl);
  }, [fileUrl, frameUrl]);

  if (!open) return null;

  const reset = () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    if (frameUrl) URL.revokeObjectURL(frameUrl);
    setForm(initialForm(series[0]?.albumKey)); setFile(null); setFileUrl(null); setFrame(null); setFrameUrl(null);
    setVideoDuration(0); setCoverTime(0.25); setEditing(null); setCreatedId(null); setMapPickerOpen(false); setError(""); setProgress("");
  };

  const selectFile = async (selected: File | null) => {
    if (!selected) return;
    setError(""); setFrame(null); setFrameUrl(null); setCreatedId(null);
    const isPhoto = PHOTO_TYPES.includes(selected.type as never);
    const isVideo = VIDEO_TYPES.includes(selected.type as never);
    if (!isPhoto && !isVideo) { setError("支持 JPG、PNG、WebP、AVIF、MP4 与 WebM"); return; }
    if ((isPhoto && selected.size > PHOTO_MAX_BYTES) || (isVideo && selected.size > VIDEO_MAX_BYTES)) {
      setError(isPhoto ? "照片不能超过 25 MB" : "视频不能超过 90 MB"); return;
    }
    if (isVideo && !document.createElement("video").canPlayType(selected.type)) {
      setError("当前浏览器无法解码这个视频，请换用 H.264 MP4 或 WebM"); return;
    }
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    setFile(selected);
    setFileUrl(URL.createObjectURL(selected));
    if (isVideo) {
      try {
        const details = await videoMetadata(selected);
        setVideoDuration(details.duration);
        const nextTime = Math.min(0.5, Math.max(0, details.duration / 3));
        setCoverTime(nextTime);
        await captureCover(selected, nextTime);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "无法读取视频");
      }
    }
  };

  const captureCover = async (target = file, time = coverTime) => {
    if (!target || !target.type.startsWith("video/")) return;
    setBusy(true); setProgress("正在截取封面…"); setError("");
    try {
      const next = await canvasBlob(await videoFrame(target, time), 0.9);
      if (frameUrl) URL.revokeObjectURL(frameUrl);
      setFrame(next); setFrameUrl(URL.createObjectURL(next));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "封面截取失败");
    } finally {
      setBusy(false); setProgress("");
    }
  };

  const metadata = (assets?: ProcessedMedia) => ({
    type: editing?.type ?? type,
    title: form.title,
    date: form.date,
    album: form.album,
    place: form.place,
    longitude: Number(form.longitude),
    latitude: Number(form.latitude),
    categories: form.categories,
    moods: form.moods,
    width: assets?.width ?? editing?.width ?? 1,
    height: assets?.height ?? editing?.height ?? 1,
    duration: assets?.duration ?? editing?.duration,
    palette: assets?.palette ?? editing?.palette ?? ["#1b1b1b", "#777777", "#d8d8d8"],
    exif: assets?.exif ?? editing?.exif ?? {},
    originalName: file?.name ?? editing?.title ?? "upload",
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      if (editing) {
        setProgress("正在保存资料…");
        const response = await fetch("/api/media/" + editing.id, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ metadata: metadata() }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "保存失败");
        await onChanged(); reset(); setTab("manage");
      } else {
        if (!file) throw new Error("请先选择照片或视频");
        setProgress("正在生成响应式预览…");
        const assets = await derivedAssets(file, type, coverTime, frame);
        const uploadFiles = {
          original: file,
          preview640: new File([assets.preview640], "preview-640.webp", { type: "image/webp" }),
          preview1280: new File([assets.preview1280], "preview-1280.webp", { type: "image/webp" }),
          blur: new File([assets.blur], "blur.webp", { type: "image/webp" }),
        };
        setProgress("正在创建安全上传会话…");
        const response = await fetch("/api/media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            metadata: metadata(assets),
            files: Object.fromEntries(Object.entries(uploadFiles).map(([kind, upload]) => [kind, {
              type: upload.type,
              size: upload.size,
              name: upload.name,
            }])),
          }),
        });
        const session = await response.json() as { id?: string; error?: string; uploads?: Record<string, UploadTarget> };
        if (!response.ok || !session.id || !session.uploads) throw new Error(session.error || "无法创建上传会话");
        try {
          const entries = Object.entries(uploadFiles) as Array<[keyof typeof uploadFiles, File]>;
          for (const [index, [kind, upload]] of entries.entries()) {
            setProgress(`正在直传媒体 ${index + 1} / ${entries.length}…`);
            const target = session.uploads[kind];
            const uploaded = await fetch(target.url, { method: target.method, headers: target.headers, body: upload });
            if (!uploaded.ok) throw new Error(`媒体直传失败（${uploaded.status}）`);
          }
          setProgress("正在校验并保存草稿…");
          const completed = await fetch(`/api/media/${session.id}/complete`, { method: "POST" });
          const result = await completed.json();
          if (!completed.ok) throw new Error(result.error || "上传校验失败");
        } catch (caught) {
          await fetch(`/api/media/${session.id}/upload`, { method: "DELETE" }).catch(() => undefined);
          throw caught;
        }
        setCreatedId(session.id);
        await onChanged();
        setProgress("草稿已保存，请确认预览后发布");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败");
      setProgress("");
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (id: string, status: "draft" | "published") => {
    setBusy(true); setError(""); setProgress(status === "published" ? "正在发布…" : "正在下架…");
    try {
      const response = await fetch("/api/media/" + id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "状态更新失败");
      await onChanged();
      if (createdId === id && status === "published") { reset(); onClose(); }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "状态更新失败");
    } finally { setBusy(false); setProgress(""); }
  };

  const editItem = (item: MediaItem) => {
    setEditing(item);
    setForm({
      title: item.title, date: item.date, album: item.album, place: item.place,
      longitude: String(item.coordinates[0]), latitude: String(item.coordinates[1]),
      categories: item.categories, moods: item.moods,
    });
    setTab("add"); setCreatedId(null); setMapPickerOpen(false); setError(""); setProgress("");
  };

  const remove = async (item: MediaItem) => {
    if (!window.confirm("确认永久删除“" + item.title + "”及其媒体文件？")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/media/" + item.id, { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "删除失败");
      }
      await onChanged();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "删除失败"); }
    finally { setBusy(false); }
  };

  const startSeries = (entry?: SeriesItem) => {
    setEditingSeries(entry ?? null);
    setSeriesForm(entry ? {
      title: entry.title,
      slug: entry.slug,
      description: entry.description,
      coverMediaId: entry.coverMediaId ?? "",
      sortOrder: String(entry.sortOrder),
      status: entry.status,
    } : emptySeriesForm(series.length + 1));
    setError(""); setProgress("");
  };

  const saveSeries = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(""); setProgress("正在保存系列…");
    try {
      const response = await fetch(editingSeries ? `/api/series/${editingSeries.id}` : "/api/series", {
        method: editingSeries ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...seriesForm,
          coverMediaId: seriesForm.coverMediaId || null,
          sortOrder: Number(seriesForm.sortOrder),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "系列保存失败");
      await onChanged();
      startSeries();
      setProgress("系列已保存");
      window.setTimeout(() => setProgress(""), 1800);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "系列保存失败");
      setProgress("");
    } finally { setBusy(false); }
  };

  return (
    <div className="manager" role="dialog" aria-modal="true" aria-label="作品管理">
      <button className="manager__backdrop" type="button" onClick={() => { setMapPickerOpen(false); onClose(); }} aria-label="关闭作品管理" />
      <section className="manager__panel">
        <header className="manager__header">
          <div><span>PRIVATE STUDIO</span><h2>添加与管理作品</h2></div>
          <button type="button" onClick={() => { setMapPickerOpen(false); onClose(); }}>CLOSE ×</button>
        </header>
        <nav className="manager__tabs" aria-label="作品管理方式">
          <button type="button" className={tab === "add" ? "is-active" : ""} onClick={() => { setTab("add"); if (!editing) reset(); }}>{editing ? "编辑作品" : "添加作品"}</button>
          <button type="button" className={tab === "manage" ? "is-active" : ""} onClick={() => { setTab("manage"); setEditing(null); }}>管理新作 <sup>{uploaded.length}</sup></button>
          <button type="button" className={tab === "series" ? "is-active" : ""} onClick={() => { setTab("series"); setEditing(null); startSeries(); }}>作品系列 <sup>{series.length}</sup></button>
        </nav>

        {tab === "add" ? (
          <form className="manager-form" onSubmit={submit}>
            <div className="manager-form__preview">
              {!editing && !fileUrl && <label className="file-drop"><input type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm" onChange={(event) => void selectFile(event.target.files?.[0] ?? null)} /><span>＋</span><strong>选择照片或视频</strong><small>JPG · PNG · WEBP · AVIF · MP4 · WEBM</small></label>}
              {editing && <div className="manager-media"><img src={editing.type === "video" ? editing.poster : editing.srcSet?.[1]?.src ?? editing.src} alt={editing.title} /><span>EDITING / {editing.status.toUpperCase()}</span></div>}
              {!editing && fileUrl && type === "photo" && <div className="manager-media"><img src={fileUrl} alt="待上传照片预览" /><button type="button" onClick={reset}>更换文件</button></div>}
              {!editing && fileUrl && type === "video" && <div className="manager-media"><video src={fileUrl} controls playsInline /><button type="button" onClick={reset}>更换文件</button></div>}
              {!editing && type === "video" && file && (
                <div className="cover-picker">
                  {frameUrl && <img src={frameUrl} alt="当前视频封面" />}
                  <label>封面时间 / {coverTime.toFixed(1)}s<input type="range" min="0" max={Math.max(0.1, videoDuration - 0.1)} step="0.1" value={coverTime} onChange={(event) => setCoverTime(Number(event.target.value))} /></label>
                  <button type="button" disabled={busy} onClick={() => void captureCover()}>截取当前画面</button>
                </div>
              )}
            </div>
            <div className="manager-form__fields">
              <label>作品标题<input required maxLength={80} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="为这一帧命名" /></label>
              <div className="field-pair"><label>拍摄日期<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label><label>作品系列<select required value={form.album} onChange={(event) => setForm({ ...form, album: event.target.value })}>{!series.some((entry) => entry.albumKey === form.album) && <option value={form.album}>{form.album}</option>}{series.map((entry) => <option key={entry.id} value={entry.albumKey}>{entry.title}{entry.status === "draft" ? "（未公开）" : ""}</option>)}</select></label></div>
              <label>地点<input required maxLength={60} value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })} placeholder="例如：济州岛" /></label>
              <div className="location-coordinate">
                <div className="location-coordinate__head">
                  <div><span>拍摄坐标</span><small>地图选点后仍可手动微调</small></div>
                  <button type="button" aria-expanded={mapPickerOpen} onClick={() => setMapPickerOpen((current) => !current)}>{mapPickerOpen ? "收起地图" : "在地图中选择位置"} ↗</button>
                </div>
                <div className="field-pair"><label>经度<input required type="number" min="-180" max="180" step="0.000001" value={form.longitude} onChange={(event) => setForm({ ...form, longitude: event.target.value })} /></label><label>纬度<input required type="number" min="-90" max="90" step="0.000001" value={form.latitude} onChange={(event) => setForm({ ...form, latitude: event.target.value })} /></label></div>
                {mapPickerOpen && (
                  <LocationPicker
                    longitude={form.longitude}
                    latitude={form.latitude}
                    onChange={([longitude, latitude]) => setForm((current) => ({ ...current, longitude: longitude.toFixed(6), latitude: latitude.toFixed(6) }))}
                  />
                )}
              </div>
              <fieldset><legend>分类</legend><div className="choice-row">{CATEGORIES.map((value) => <button type="button" key={value} className={form.categories.includes(value) ? "is-active" : ""} onClick={() => setForm({ ...form, categories: toggle(form.categories, value) })}>{value}</button>)}</div></fieldset>
              <fieldset><legend>情绪</legend><div className="choice-row">{MOODS.map((value) => <button type="button" key={value} className={form.moods.includes(value) ? "is-active" : ""} onClick={() => setForm({ ...form, moods: toggle(form.moods, value) })}>{value}</button>)}</div></fieldset>
              {error && <p className="manager-error" role="alert">{error}</p>}
              {progress && <p className="manager-progress">{progress}</p>}
              <div className="manager-actions">
                <button type="submit" disabled={busy || (!editing && !file)}>{editing ? "保存修改" : createdId ? "草稿已保存" : "保存为草稿"} ↗</button>
                {createdId && <button type="button" disabled={busy} onClick={() => void changeStatus(createdId, "published")}>确认并发布</button>}
              </div>
            </div>
          </form>
        ) : tab === "manage" ? (
          <div className="manager-list">
            {!uploaded.length && <p>还没有新上传的作品。</p>}
            {uploaded.map((item) => (
              <article key={item.id}>
                <img src={item.type === "video" ? item.poster : item.srcSet?.[0]?.src ?? item.src} alt="" />
                <div><span>{item.type.toUpperCase()} · {item.status.toUpperCase()}</span><h3>{item.title}</h3><p>{item.place} · {item.date}</p></div>
                <div className="manager-list__actions"><button type="button" onClick={() => editItem(item)}>编辑</button><button type="button" disabled={busy} onClick={() => void changeStatus(item.id, item.status === "published" ? "draft" : "published")}>{item.status === "published" ? "下架" : "发布"}</button><button type="button" disabled={busy} onClick={() => void remove(item)}>删除</button></div>
              </article>
            ))}
            {error && <p className="manager-error" role="alert">{error}</p>}
          </div>
        ) : (
          <div className="series-manager">
            <form className="series-editor" onSubmit={saveSeries}>
              <div className="series-editor__heading"><div><span>{editingSeries ? "EDIT SERIES" : "NEW SERIES"}</span><h3>{editingSeries ? editingSeries.title : "创建作品系列"}</h3></div>{editingSeries && <button type="button" onClick={() => startSeries()}>新建系列 ＋</button>}</div>
              <div className="field-pair">
                <label>系列标题<input required maxLength={80} value={seriesForm.title} onChange={(event) => setSeriesForm({ ...seriesForm, title: event.target.value })} /></label>
                <label>公开链接<input required disabled={editingSeries?.status === "published"} value={seriesForm.slug} onChange={(event) => setSeriesForm({ ...seriesForm, slug: event.target.value.toLowerCase() })} pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*" /></label>
              </div>
              <label>系列简介<textarea required maxLength={360} rows={4} value={seriesForm.description} onChange={(event) => setSeriesForm({ ...seriesForm, description: event.target.value })} /></label>
              <div className="field-pair">
                <label>封面作品<select value={seriesForm.coverMediaId} onChange={(event) => setSeriesForm({ ...seriesForm, coverMediaId: event.target.value })}><option value="">自动选择第一张</option>{items.filter((item) => item.origin === "bundled" || item.status === "published").map((item) => <option key={item.id} value={item.id}>{item.title} · {item.place}</option>)}</select></label>
                <label>排序<input required type="number" min="0" max="9999" value={seriesForm.sortOrder} onChange={(event) => setSeriesForm({ ...seriesForm, sortOrder: event.target.value })} /></label>
              </div>
              <label>公开状态<select value={seriesForm.status} onChange={(event) => setSeriesForm({ ...seriesForm, status: event.target.value as "draft" | "published" })}><option value="draft">暂不公开</option><option value="published">公开系列</option></select></label>
              {error && <p className="manager-error" role="alert">{error}</p>}
              {progress && <p className="manager-progress" role="status">{progress}</p>}
              <div className="manager-actions"><button type="submit" disabled={busy}>{editingSeries ? "保存系列" : "创建系列"} ↗</button>{editingSeries?.status === "published" && <a href={`/series/${editingSeries.slug}`} target="_blank" rel="noreferrer">查看公开页面 ↗</a>}</div>
            </form>
            <div className="series-manager__list">
              {series.map((entry) => <button type="button" key={entry.id} className={editingSeries?.id === entry.id ? "is-active" : ""} onClick={() => startSeries(entry)}><span>{String(entry.sortOrder).padStart(3, "0")} · {entry.status.toUpperCase()}</span><strong>{entry.title}</strong><small>{entry.mediaCount} FRAMES · /{entry.slug}</small></button>)}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
