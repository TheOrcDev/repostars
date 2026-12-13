import type { RepoChartData } from "@/components/charts/star-history-data";
import type { RepoData } from "@/lib/repo-cache";

/** The landing page's live example: fixed repos, so never fetched per visit. */
export const EXAMPLE_REPOS = ["ollama/ollama", "langchain-ai/langchain"];

/** Points kept per repo; the chart resamples to 200 rows anyway. */
const MAX_POINTS = 240;

export interface ExampleData {
  /** ISO date of the newest point: what "as of" the totals are. */
  asOf: string;
  names: string[];
  series: RepoChartData[];
}

/**
 * Sampled histories for the landing chart. Keeps the first and last points
 * (the last one is the exact current total). Returns null when any repo has
 * no exact history, so an estimate never replaces the snapshot.
 */
export function toExampleData(repos: RepoData[]): ExampleData | null {
  if (repos.some((r) => r.estimated || r.history.length < 2)) {
    return null;
  }
  const series = repos.map(({ history, info }) => {
    const stride = Math.ceil(history.length / MAX_POINTS);
    return {
      data: history.filter(
        (_, i) => i % stride === 0 || i === history.length - 1
      ),
      estimated: false,
      name: info.fullName,
    };
  });
  const asOf = series
    .map((s) => s.data.at(-1)?.date ?? "")
    .sort()
    .at(-1);
  return {
    asOf: (asOf ?? "").slice(0, 10),
    names: series.map((s) => s.name),
    series,
  };
}

const asOfFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** "Dec 13, 2026" for the snapshot note (UTC, so server and client agree). */
export function formatAsOf(asOf: string): string {
  const date = new Date(`${asOf.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : asOfFormat.format(date);
}
