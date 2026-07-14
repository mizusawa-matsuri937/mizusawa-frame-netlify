import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WorkDetail from "../../WorkDetail";
import { loadArchive } from "../../lib/archive-server";
import { absoluteSiteUrl } from "../../lib/metadata";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

async function publishedWork(id: string) {
  const archive = await loadArchive(`/work/${encodeURIComponent(id)}`);
  const item = archive.items.find((entry) => entry.id === id && (entry.origin === "bundled" || entry.status === "published"));
  return { archive, item };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const { item } = await publishedWork(id);
  if (!item) return { title: "作品未找到 — MIZUSAWA / FRAME" };
  const imagePath = item.type === "video" ? item.poster ?? item.src : item.srcSet?.find((size) => size.width === 1280)?.src ?? item.src;
  const image = await absoluteSiteUrl(imagePath);
  const title = `${item.title} — MIZUSAWA / FRAME`;
  const description = `${item.place} · ${item.date} · ${item.album}`;
  return {
    title,
    description,
    openGraph: { title, description, type: "article", images: [{ url: image, alt: `${item.title}，${item.place}` }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function WorkPage({ params }: PageProps) {
  const { id } = await params;
  const { archive, item } = await publishedWork(id);
  if (!item) notFound();
  return <WorkDetail initialArchive={archive} initialId={item.id} />;
}
