import { loadArchive } from "../../lib/archive-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const archive = await loadArchive();
  return Response.json(archive, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
