import PhotographyExperience from "./PhotographyExperience";
import { loadArchive } from "./lib/archive-server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const initialArchive = await loadArchive();
  return <PhotographyExperience initialArchive={initialArchive} />;
}
