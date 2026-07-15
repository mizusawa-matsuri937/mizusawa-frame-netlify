"use client";

import Link from "next/link";
import { MediaVisual, SeriesGrid } from "./PhotographyExperience";
import type { ArchivePayload, SeriesItem } from "./data/media";

function ArchiveHeader({ title, eyebrow, note, back = "/#gallery" }: { title: string; eyebrow: string; note: string; back?: string }) {
  return (
    <header className="view-header series-page__header">
      <Link className="back-button" href={back}><span>←</span> M / F</Link>
      <div className="view-heading"><span>{eyebrow}</span><strong>{title}</strong></div>
      <p>{note}</p>
    </header>
  );
}

export function SeriesIndexExperience({ archive }: { archive: ArchivePayload }) {
  return (
    <main className="view series-page">
      <ArchiveHeader title="作品系列" eyebrow="02B / SERIES" note="按地点与时间重新组织观看" />
      <section className="series-page__intro">
        <span>CURATED ARCHIVE</span>
        <h1>每一组照片，<br />都有自己的行进方向。</h1>
        <p>从城市霓虹到海岸风声，系列让相邻的画面重新彼此说明。</p>
      </section>
      <section className="series-page__grid"><SeriesGrid series={archive.series} items={archive.items} /></section>
    </main>
  );
}

export function SeriesDetailExperience({ archive, series }: { archive: ArchivePayload; series: SeriesItem }) {
  const items = archive.items.filter((item) => item.album === series.albumKey && (item.origin === "bundled" || item.status === "published"));
  const cover = items.find((item) => item.id === series.coverMediaId) ?? items[0];
  return (
    <main className="view series-detail">
      <ArchiveHeader title={series.title} eyebrow="SERIES / ARCHIVE" note={`${series.mediaCount} FRAMES`} back="/series" />
      <section className="series-detail__hero">
        <div className="series-detail__cover">{cover && <MediaVisual item={cover} eager />}</div>
        <div className="series-detail__copy">
          <span>{series.dateStart?.replaceAll("-", ".")} — {series.dateEnd?.replaceAll("-", ".")}</span>
          <h1>{series.title}</h1>
          <p>{series.description}</p>
          <small>{String(series.mediaCount).padStart(2, "0")} PHOTOGRAPHS / MOTION</small>
        </div>
      </section>
      <section className="series-detail__works">
        {items.map((item, index) => (
          <Link href={`/work/${encodeURIComponent(item.id)}`} className="series-work" key={item.id}>
            <span><MediaVisual item={item} eager={index < 2} /></span>
            <div><small>{String(index + 1).padStart(2, "0")}</small><strong>{item.title}</strong><em>{item.place} · {item.date.replaceAll("-", ".")}</em></div>
          </Link>
        ))}
      </section>
    </main>
  );
}
