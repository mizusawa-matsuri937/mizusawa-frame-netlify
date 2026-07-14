"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const TRACKS = [
  { title: "「戦場ヶ原、蕩れ」", artist: "神前暁", src: "/audio/senjougahara-tore.m4a" },
  { title: "僕達の戦い", artist: "MIZUSAWA ARCHIVE", src: "/audio/bokutachi-no-tatakai.m4a" },
] as const;

const STORAGE_KEY = "mizusawa-frame:ambient-player";
const DEFAULT_VOLUME = 0.18;

type Preference = { enabled: boolean; muted: boolean; volume: number; track: number };

function storedPreference(): Preference {
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Preference>;
    return {
      enabled: value.enabled !== false,
      muted: Boolean(value.muted),
      volume: typeof value.volume === "number" ? Math.max(0, Math.min(0.45, value.volume)) : DEFAULT_VOLUME,
      track: typeof value.track === "number" ? Math.max(0, Math.min(TRACKS.length - 1, Math.floor(value.track))) : 0,
    };
  } catch {
    return { enabled: true, muted: false, volume: DEFAULT_VOLUME, track: 0 };
  }
}

export default function AmbientPlayer() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | null>(null);
  const resumeAfterVideo = useRef(false);
  const loadedTrackRef = useRef(0);
  const playAttemptRef = useRef(0);
  const playingRef = useRef(false);
  const mutedRef = useRef(false);
  const volumeRef = useRef(DEFAULT_VOLUME);
  const preferenceRef = useRef<Preference>({ enabled: true, muted: false, volume: DEFAULT_VOLUME, track: 0 });
  const [track, setTrack] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [ready, setReady] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);

  const persist = useCallback((patch: Partial<Preference>) => {
    preferenceRef.current = { ...preferenceRef.current, ...patch };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferenceRef.current));
  }, []);

  const fadeTo = useCallback((target: number, duration = 420, onDone?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeRef.current !== null) cancelAnimationFrame(fadeRef.current);
    const start = audio.volume;
    const targetVolume = Math.max(0, Math.min(1, target));
    const started = performance.now();
    const frame = (now: number) => {
      const progress = Math.max(0, Math.min(1, (now - started) / duration));
      audio.volume = Math.max(0, Math.min(1, start + (targetVolume - start) * progress));
      if (progress < 1) fadeRef.current = requestAnimationFrame(frame);
      else { fadeRef.current = null; onDone?.(); }
    };
    fadeRef.current = requestAnimationFrame(frame);
  }, []);

  const start = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || mutedRef.current) return;
    const attempt = ++playAttemptRef.current;
    playingRef.current = true;
    try {
      if (audio.error) audio.load();
      audio.volume = 0;
      await audio.play();
      if (attempt !== playAttemptRef.current) return;
      setPlaying(true);
      setPlaybackError(false);
      fadeTo(volumeRef.current);
    } catch {
      if (attempt !== playAttemptRef.current) return;
      playingRef.current = false;
      setPlaying(false);
      setPlaybackError(true);
    }
  }, [fadeTo]);

  const pause = useCallback((remember = true) => {
    const audio = audioRef.current;
    if (!audio) return;
    playAttemptRef.current += 1;
    fadeTo(0, 300, () => audio.pause());
    playingRef.current = false;
    setPlaying(false);
    if (remember) persist({ enabled: false });
  }, [fadeTo, persist]);

  useEffect(() => {
    const preference = storedPreference();
    preferenceRef.current = preference;
    mutedRef.current = preference.muted;
    volumeRef.current = preference.volume;
    const hydrate = window.setTimeout(() => {
      setTrack(preference.track);
      setMuted(preference.muted);
      setVolume(preference.volume);
      setReady(true);
    }, 0);
    const begin = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(".ambient-player")) return;
      if (preferenceRef.current.enabled && !preferenceRef.current.muted) void start();
      window.removeEventListener("pointerdown", begin);
      window.removeEventListener("keydown", begin);
    };
    window.addEventListener("pointerdown", begin);
    window.addEventListener("keydown", begin);
    return () => {
      window.clearTimeout(hydrate);
      window.removeEventListener("pointerdown", begin);
      window.removeEventListener("keydown", begin);
    };
  }, [start]);

  useEffect(() => {
    if (!ready) return;
    persist({ track });
    if (loadedTrackRef.current === track) return;
    loadedTrackRef.current = track;
    const audio = audioRef.current;
    if (audio) {
      audio.load();
      if (playingRef.current && !mutedRef.current) void start();
    }
  }, [track, ready, persist, start]);

  useEffect(() => {
    const onVideoPlay = () => {
      const audio = audioRef.current;
      resumeAfterVideo.current = Boolean(audio && !audio.paused && playingRef.current);
      if (resumeAfterVideo.current && audio) fadeTo(0, 280, () => audio.pause());
    };
    const onVideoStop = () => {
      if (!resumeAfterVideo.current || !playingRef.current || mutedRef.current) return;
      resumeAfterVideo.current = false;
      void start();
    };
    window.addEventListener("archive-video-play", onVideoPlay);
    window.addEventListener("archive-video-stop", onVideoStop);
    return () => {
      window.removeEventListener("archive-video-play", onVideoPlay);
      window.removeEventListener("archive-video-stop", onVideoStop);
    };
  }, [fadeTo, start]);

  useEffect(() => () => {
    if (fadeRef.current !== null) cancelAnimationFrame(fadeRef.current);
  }, []);

  const toggle = () => {
    if (playingRef.current) pause();
    else {
      persist({ enabled: true, muted: false });
      mutedRef.current = false;
      setMuted(false);
      void start();
    }
  };

  const move = (direction: number) => {
    const next = (track + direction + TRACKS.length) % TRACKS.length;
    playingRef.current = true;
    setTrack(next);
    persist({ track: next, enabled: true });
    setPlaying(true);
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    persist({ muted: next, enabled: !next && (playing || preferenceRef.current.enabled) });
    if (next) pause(false);
    else void start();
  };

  const changeVolume = (next: number) => {
    setVolume(next);
    volumeRef.current = next;
    persist({ volume: next });
    if (audioRef.current && !muted) audioRef.current.volume = next;
  };

  const current = TRACKS[track];
  return (
    <aside className="ambient-player" aria-label="背景音乐播放器" data-playing={playing}>
      <audio ref={audioRef} preload="auto" muted={muted} onEnded={() => move(1)} onError={() => setPlaybackError(true)}>
        <source src={current.src} type="audio/mp4" />
      </audio>
      <button type="button" className="ambient-player__sound" onClick={toggle} aria-label={playing ? "暂停背景音乐" : playbackError ? "重试播放背景音乐" : "播放背景音乐"}>{playing ? "SOUND ON" : playbackError ? "SOUND RETRY" : "SOUND OFF"}<i /></button>
      <div className="ambient-player__track" aria-live="polite"><span>{String(track + 1).padStart(2, "0")} / {String(TRACKS.length).padStart(2, "0")}</span><strong>{current.title}</strong><small>{current.artist}</small></div>
      <div className="ambient-player__controls">
        <button type="button" onClick={() => move(-1)} aria-label="上一首">←</button>
        <button type="button" onClick={toggle} aria-label={playing ? "暂停" : "播放"}>{playing ? "Ⅱ" : "▶"}</button>
        <button type="button" onClick={() => move(1)} aria-label="下一首">→</button>
        <button type="button" onClick={toggleMute} aria-label={muted ? "取消静音" : "静音"}>{muted ? "MUTED" : "VOL"}</button>
        <input type="range" min="0" max="0.45" step="0.01" value={volume} onChange={(event) => changeVolume(Number(event.target.value))} aria-label="背景音乐音量" />
      </div>
    </aside>
  );
}
