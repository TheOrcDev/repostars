import { cacheLife } from "next/cache";
import {
  EXAMPLE_REPOS,
  type ExampleData,
  toExampleData,
} from "@/lib/example-series";
import snapshot from "@/lib/example-snapshot.json";
import { getRepoData } from "@/lib/repo-cache";

async function loadLiveExample(): Promise<ExampleData | null> {
  try {
    const repos = await Promise.all(
      EXAMPLE_REPOS.map((name) => {
        const [owner, repo] = name.split("/");
        return getRepoData(owner, repo);
      })
    );
    return toExampleData(repos);
  } catch {
    return null;
  }
}

/**
 * Landing example data. The page calls this from its static shell, so it
 * runs at build time and on background revalidation, and every visit reads
 * the prerendered result: no GitHub request ever sits on the request path.
 * When GitHub fails, the committed snapshot (`pnpm snapshot:example`) keeps
 * the chart drawn and a refresh is retried soon in the background.
 */
export async function getExample(): Promise<ExampleData> {
  "use cache";
  const live = await loadLiveExample();
  if (!live) {
    cacheLife("minutes");
    return snapshot;
  }
  cacheLife("days");
  return live;
}

export type { ExampleData } from "@/lib/example-series";
