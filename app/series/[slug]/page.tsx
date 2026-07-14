import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeriesDetailExperience } from "../../SeriesExperience";
import { loadArchive } from "../../lib/archive-server";
import { absoluteSiteUrl } from "../../lib/metadata";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

async function publishedSeries(slug: string) {
  const archive = await loadArchive(`/series/${encodeURIComponent(slug)}`);
  const series = archive.series.find((entry) => entry.slug === slug && entry.status === "published" && entry.mediaCount > 0);
  return { archive, series };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { archive, series } = await publishedSeries(slug);
  if (!series) return { title: "系列未找到 — MIZUSAWA / FRAME" };
  const cover = archive.items.find((item) => item.id === series.coverMediaId) ?? archive.items.find((item) => item.album === series.albumKey);
  const imagePath = cover ? cover.type === "video" ? cover.poster ?? cover.src : cover.srcSet?.find((size) => size.width === 1280)?.src ?? cover.src : "/og.png";
  const image = await absoluteSiteUrl(imagePath);
  const title = `${series.title} — MIZUSAWA / FRAME`;
  return {
    title,
    description: series.description,
    openGraph: { title, description: series.description, type: "website", images: [{ url: image, alt: series.title }] },
    twitter: { card: "summary_large_image", title, description: series.description, images: [image] },
  };
}

export default async function SeriesDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const { archive, series } = await publishedSeries(slug);
  if (!series) notFound();
  return <SeriesDetailExperience archive={archive} series={series} />;
}
