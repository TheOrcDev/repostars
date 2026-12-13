/**
 * Refresh the committed fallback for the landing example chart.
 *
 *   GITHUB_TOKEN=... pnpm snapshot:example
 *
 * The live page refreshes the example on its own (build time and background
 * revalidation); this file is only drawn when GitHub is unreachable then.
 */
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { EXAMPLE_REPOS, toExampleData } from "../lib/example-series.ts";
import { getRepoData } from "../lib/repo-cache.ts";

const repos = await Promise.all(
  EXAMPLE_REPOS.map((name) => {
    const [owner, repo] = name.split("/");
    return getRepoData(owner, repo);
  })
);
const example = toExampleData(repos);
if (!example) {
  throw new Error(
    "GitHub returned estimated history; set GITHUB_TOKEN and retry."
  );
}
const file = join(import.meta.dirname, "../lib/example-snapshot.json");
await writeFile(file, `${JSON.stringify(example)}\n`);
console.log(`Wrote ${file} (as of ${example.asOf})`);
