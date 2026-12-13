/**
 * Render the site's own share image (what a bare https://repostars.dev link
 * shows on X, Slack, Discord, LinkedIn) into public/og-image.jpg.
 *
 *   pnpm og:site              re-render from the committed history snapshot
 *   pnpm og:site --refresh    refetch the example histories from GitHub first
 *
 * `--refresh` needs a token that can read star history, for example
 * `GITHUB_TOKEN=$(gh auth token) pnpm og:site --refresh`.
 *
 * The card is drawn by Satori (next/og) as PNG, then saved as JPEG with
 * sharp: the night-sky photo makes a lossless 1200×630 PNG ~1 MB.
 * After changing the image, bump SITE_OG_VERSION in lib/og/share-image.ts so
 * link crawlers refetch it.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { createElement } from "react";
import sharp from "sharp";
import { buildOgChart, type OgLoadedRepo } from "../lib/og/load-og-repos";
import {
  SITE_OG_FONT,
  SITE_OG_HEIGHT,
  SITE_OG_WIDTH,
  SiteOgCard,
} from "../lib/og/site-og-card";
import { themes } from "../lib/themes";

const ROOT = process.cwd();
const ASSETS = join(ROOT, "scripts", "site-og");
const SNAPSHOT_FILE = join(ASSETS, "example-history.json");
const OUTPUT_FILE = join(ROOT, "public", "og-image.jpg");
const PREVIEW_DIR = join(ROOT, ".og-preview");
const GEIST_DIR = join(
  ROOT,
  "node_modules",
  "geist",
  "dist",
  "fonts",
  "geist-sans"
);
/** Same pair as the landing's live example (components/example.tsx). */
const EXAMPLE_REPOS = ["ollama/ollama", "langchain-ai/langchain"];
const JPEG_QUALITY = 88;

interface SnapshotRepo {
  createdAt: string;
  fullName: string;
  /** `[isoDate, cumulativeStars]` pairs. */
  history: [string, number][];
  stars: number;
}

interface Snapshot {
  capturedAt: string;
  repos: SnapshotRepo[];
}

async function fetchSnapshot(): Promise<Snapshot> {
  const { getRepoData } = await import("../lib/repo-cache");
  const repos: SnapshotRepo[] = [];
  for (const name of EXAMPLE_REPOS) {
    const [owner, repo] = name.split("/");
    const { estimated, history, info } = await getRepoData(owner, repo);
    if (estimated) {
      throw new Error(
        `${name} came back estimated (rate limit or token scope); refusing to bake an estimate into the share image.`
      );
    }
    repos.push({
      createdAt: info.createdAt,
      fullName: info.fullName,
      history: history.map((point) => [point.date, point.stars]),
      stars: info.stars,
    });
  }
  return { capturedAt: new Date().toISOString().slice(0, 10), repos };
}

async function loadSnapshot(): Promise<Snapshot> {
  if (process.argv.includes("--refresh")) {
    const snapshot = await fetchSnapshot();
    await writeFile(SNAPSHOT_FILE, `${JSON.stringify(snapshot)}\n`);
    return snapshot;
  }
  return JSON.parse(await readFile(SNAPSHOT_FILE, "utf8")) as Snapshot;
}

function toOgRepo(repo: SnapshotRepo): OgLoadedRepo {
  return {
    createdAt: repo.createdAt,
    description: "",
    estimated: false,
    fullName: repo.fullName,
    history: repo.history.map(([date, stars]) => ({ date, stars })),
    language: null,
    requestedName: repo.fullName,
    stars: repo.stars,
    status: "ok",
  };
}

async function font(path: string) {
  const buffer = await readFile(path);
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  );
}

async function skyDataUrl() {
  const jpeg = await sharp(join(ROOT, "public", "sky-desktop.webp"))
    .resize(SITE_OG_WIDTH, SITE_OG_HEIGHT, { fit: "cover", position: "centre" })
    .jpeg({ quality: 92 })
    .toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

const snapshot = await loadSnapshot();
const theme = themes.dark;
const chart = buildOgChart(snapshot.repos.map(toOgRepo), theme);
if (!chart) {
  throw new Error("The example snapshot has no history to draw.");
}

const [background, regular, medium, semibold, accent] = await Promise.all([
  skyDataUrl(),
  font(join(GEIST_DIR, "Geist-Regular.ttf")),
  font(join(GEIST_DIR, "Geist-Medium.ttf")),
  font(join(GEIST_DIR, "Geist-SemiBold.ttf")),
  font(join(ASSETS, "InstrumentSerif-Italic.ttf")),
]);

const response = new ImageResponse(
  createElement(SiteOgCard, { background, chart, theme }),
  {
    fonts: [
      { data: regular, name: SITE_OG_FONT.sans, style: "normal", weight: 400 },
      { data: medium, name: SITE_OG_FONT.sans, style: "normal", weight: 500 },
      { data: semibold, name: SITE_OG_FONT.sans, style: "normal", weight: 600 },
      { data: accent, name: SITE_OG_FONT.accent, style: "normal", weight: 400 },
    ],
    height: SITE_OG_HEIGHT,
    width: SITE_OG_WIDTH,
  }
);
const png = Buffer.from(await response.arrayBuffer());

await mkdir(PREVIEW_DIR, { recursive: true });
await writeFile(join(PREVIEW_DIR, "site-og.png"), png);

// 4:4:4 chroma keeps the purple headline and coloured tags crisp.
const jpeg = await sharp(png)
  .jpeg({ chromaSubsampling: "4:4:4", mozjpeg: true, quality: JPEG_QUALITY })
  .toBuffer();
await writeFile(OUTPUT_FILE, jpeg);

console.log(
  `public/og-image.jpg ${(jpeg.length / 1024).toFixed(0)} KB (data from ${snapshot.capturedAt})`
);
