import type { Metadata } from "next";
import { SeriesIndexExperience } from "../SeriesExperience";
import { loadArchive } from "../lib/archive-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "作品系列 — MIZUSAWA / FRAME",
  description: "按地点与时间浏览 MIZUSAWA / FRAME 摄影系列。",
};

export default async function SeriesPage() {
  return <SeriesIndexExperience archive={await loadArchive("/series")} />;
}
