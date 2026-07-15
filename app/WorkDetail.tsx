"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Lightbox } from "./PhotographyExperience";
import IdentityDialog from "./IdentityDialog";
import type { ArchivePayload, InteractionSummary, MediaItem } from "./data/media";
import { optimisticInteraction } from "./lib/reactions";

export default function WorkDetail({ initialArchive, initialId }: { initialArchive: ArchivePayload; initialId: string }) {
  const router = useRouter();
  const [archive, setArchive] = useState(initialArchive);
  const [activeId, setActiveId] = useState(initialId);
  const [notice, setNotice] = useState("");
  const [identityOpen, setIdentityOpen] = useState(false);
  const items = useMemo(() => archive.items.filter((item) => item.origin === "bundled" || item.status === "published"), [archive.items]);
  const item = items.find((entry) => entry.id === activeId) ?? items[0];

  useEffect(() => {
    const onPopState = () => {
      const match = /^\/work\/([^/]+)$/.exec(window.location.pathname);
      if (!match) router.replace("/#gallery");
      else setActiveId(decodeURIComponent(match[1]));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [router]);

  const updateInteraction = useCallback((mediaId: string, interaction: InteractionSummary) => {
    setArchive((current) => ({
      ...current,
      items: current.items.map((entry) => entry.id === mediaId ? { ...entry, interaction } : entry),
    }));
  }, []);

  const reactToMedia = useCallback(async (target: MediaItem, patch: { rating?: number | null; favorite?: boolean }) => {
    if (!archive.databaseAvailable) return;
    const previous = target.interaction;
    updateInteraction(target.id, optimisticInteraction(previous, patch));
    try {
      const response = await fetch(`/api/media/${encodeURIComponent(target.id)}/reaction`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "互动保存失败");
      updateInteraction(target.id, result.interaction as InteractionSummary);
    } catch (error) {
      updateInteraction(target.id, previous);
      setNotice(error instanceof Error ? error.message : "互动保存失败");
      window.setTimeout(() => setNotice(""), 2400);
    }
  }, [archive.databaseAvailable, updateInteraction]);

  const change = (next: MediaItem) => {
    window.history.pushState({ workDetail: true }, "", `/work/${encodeURIComponent(next.id)}`);
    setActiveId(next.id);
  };

  if (!item) return null;
  return (
    <div className="standalone-work">
      <Lightbox
        item={item}
        items={items}
        viewer={archive.viewer}
        databaseAvailable={archive.databaseAvailable}
        onClose={() => router.push("/#gallery")}
        onChange={change}
        onReact={reactToMedia}
        onLogin={() => setIdentityOpen(true)}
      />
      <IdentityDialog open={identityOpen} viewer={archive.viewer} onClose={() => setIdentityOpen(false)} />
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  );
}
