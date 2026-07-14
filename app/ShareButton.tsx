"use client";

import { useState } from "react";

type ShareTarget = {
  id: string;
  title: string;
  place: string;
};

export default function ShareButton({ item, className = "share-button" }: { item: ShareTarget; className?: string }) {
  const [label, setLabel] = useState("SHARE ↗");

  const share = async () => {
    const url = new URL(`/work/${encodeURIComponent(item.id)}`, window.location.origin).toString();
    const data = { title: `${item.title} — MIZUSAWA / FRAME`, text: `${item.place} · ${item.title}`, url };
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(url);
      setLabel("LINK COPIED ✓");
      window.setTimeout(() => setLabel("SHARE ↗"), 1800);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setLabel("LINK COPIED ✓");
      } catch {
        setLabel("COPY FAILED");
      }
      window.setTimeout(() => setLabel("SHARE ↗"), 1800);
    }
  };

  return <button type="button" className={className} onClick={(event) => { event.stopPropagation(); void share(); }}>{label}</button>;
}
