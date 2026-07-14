export function archiveAssetsQuery(owner: boolean): string {
  return owner
    ? "SELECT * FROM media_assets ORDER BY date ASC, created_at ASC"
    : "SELECT * FROM media_assets WHERE status = 'published' ORDER BY date ASC, created_at ASC";
}

export function canReadMediaAsset(status: "draft" | "published", owner: boolean): boolean {
  return status === "published" || owner;
}
