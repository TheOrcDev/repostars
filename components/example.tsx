import { cacheLife } from "next/cache";
import { getRepoData, type RepoData } from "@/lib/repo-cache";

const examples = ["ollama/ollama", "langchain-ai/langchain"];

async function loadExampleRepos(): Promise<RepoData[] | null> {
  try {
    const repos = await Promise.all(
      examples.map((name) => {
        const [owner, repo] = name.split("/");
        return getRepoData(owner, repo);
      })
    );
    return repos.some((r) => r.estimated || r.history.length < 2)
      ? null
      : repos;
  } catch {
    return null;
  }
}

// Keep GitHub requests shared across visitors. Send only sampled histories
// and totals across the server/client boundary.
export async function getExample() {
  "use cache";
  const repos = await loadExampleRepos();
  if (!repos) {
    // Retry soon so a GitHub hiccup doesn't pin the fallback for hours.
    cacheLife("minutes");
    return { names: examples, series: null };
  }
  cacheLife("hours");
  // Keep the first and last points, including the exact current total.
  const series = repos.map(({ history, info }) => {
    const stride = Math.ceil(history.length / 240);
    return {
      data: history.filter(
        (_, i) => i % stride === 0 || i === history.length - 1
      ),
      estimated: false,
      name: info.fullName,
    };
  });
  return { names: series.map((r) => r.name), series };
}
export type ExampleData = ReturnType<typeof getExample>;
