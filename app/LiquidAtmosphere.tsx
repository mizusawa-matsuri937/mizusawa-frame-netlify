"use client";

import { useEffect, useRef } from "react";

type Ripple = {
  x: number;
  y: number;
  born: number;
  duration: number;
  radius: number;
};

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - value, 3);
}

export default function LiquidAtmosphere({ paused = false }: { paused?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const clearRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) clearRef.current();
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarseQuery = window.matchMedia("(pointer: coarse)");
    const ripples: Ripple[] = [];
    let frame = 0;
    let visible = !document.hidden;
    let lastMoveX = -1000;
    let lastMoveY = -1000;
    let lastMoveTime = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.35);
      canvas.width = Math.round(window.innerWidth * ratio);
      canvas.height = Math.round(window.innerHeight * ratio);
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (now: number) => {
      frame = 0;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let index = ripples.length - 1; index >= 0; index -= 1) {
        const ripple = ripples[index];
        const progress = (now - ripple.born) / ripple.duration;
        if (progress >= 1) {
          ripples.splice(index, 1);
          continue;
        }

        const expansion = easeOutCubic(progress);
        const fade = Math.pow(1 - progress, 1.4) * 0.64;
        const leadingRadius = 8 + ripple.radius * expansion;
        context.save();
        context.translate(ripple.x, ripple.y);

        for (let band = 0; band < 3; band += 1) {
          const radius = leadingRadius - band * 10;
          if (radius <= 3) continue;
          const bandFade = fade * (1 - band * 0.2);

          context.globalCompositeOperation = "source-over";
          context.beginPath();
          context.arc(0, 0, radius + 2.5, 0, Math.PI * 2);
          context.strokeStyle = `rgba(0, 15, 23, ${0.2 * bandFade})`;
          context.lineWidth = Math.max(0.7, 1.45 * (1 - progress * 0.4));
          context.shadowBlur = 0;
          context.stroke();

          context.beginPath();
          context.arc(0, 0, radius, 0, Math.PI * 2);
          context.strokeStyle = `rgba(218, 247, 252, ${0.38 * bandFade})`;
          context.lineWidth = Math.max(0.75, 1.7 * (1 - progress * 0.4));
          context.shadowColor = `rgba(106, 215, 238, ${0.26 * bandFade})`;
          context.shadowBlur = 6;
          context.stroke();
        }
        context.restore();
      }
      context.globalCompositeOperation = "source-over";
      if (visible && ripples.length && !pausedRef.current && !reducedQuery.matches) frame = requestAnimationFrame(draw);
    };

    const addRipple = (x: number, y: number) => {
      ripples.push({
        x,
        y,
        born: performance.now(),
        duration: 1380,
        radius: Math.min(116, Math.max(76, window.innerWidth * 0.075)),
      });
      if (ripples.length > 28) ripples.shift();
      if (!frame && visible && !pausedRef.current) frame = requestAnimationFrame(draw);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (pausedRef.current || event.pointerType !== "mouse" || coarseQuery.matches || reducedQuery.matches) return;
      const now = performance.now();
      const distance = Math.hypot(event.clientX - lastMoveX, event.clientY - lastMoveY);
      if (distance < 30 || now - lastMoveTime < 38) return;
      lastMoveX = event.clientX;
      lastMoveY = event.clientY;
      lastMoveTime = now;
      addRipple(event.clientX, event.clientY);
    };

    const onVisibility = () => {
      visible = !document.hidden;
      if (visible && ripples.length && !frame && !pausedRef.current && !reducedQuery.matches) frame = requestAnimationFrame(draw);
    };

    const clear = () => {
      ripples.length = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };

    const onMotionChange = () => clear();

    resize();
    clearRef.current = clear;
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    reducedQuery.addEventListener("change", onMotionChange);

    return () => {
      clear();
      clearRef.current = () => undefined;
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div className="liquid-atmosphere" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
