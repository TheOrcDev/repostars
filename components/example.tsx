import { cacheLife } from "next/cache";
import { getRepoData } from "@/lib/repo-cache";
import { Comparison } from "./comparison";

// Keep GitHub requests shared across visitors. Send only chart coordinates
// and totals across the server/client boundary.
export async function Example() {
  "use cache";
  cacheLife("hours");
  try {
    const repos = await Promise.all([
      getRepoData("vercel", "next.js"),
      getRepoData("tailwindlabs", "tailwindcss"),
    ]);
    if (repos.some((r) => r.estimated || r.history.length < 2)) {
      return <Comparison />;
    }
    const start = Date.UTC(2016, 0);
    const end = Date.now();
    const ceiling =
      Math.ceil(Math.max(...repos.map((r) => r.info.stars)) / 50_000) * 50_000;
    const series = repos.map(({ history, info }) => {
      const stride = Math.ceil(history.length / 240);
      const points = history
        .filter((_, i) => i % stride === 0 || i === history.length - 1)
        .map(({ date, stars }) => {
          const x = ((Date.parse(date) - start) / (end - start)) * 1000;
          return `${x.toFixed(1)},${(240 * (1 - stars / ceiling)).toFixed(1)}`;
        })
        .join(" ");
      return { points, name: info.fullName, stars: info.stars };
    });
    return <Comparison data={{ series, ceiling, end, start }} />;
  } catch {
    return <Comparison />;
  }
}
