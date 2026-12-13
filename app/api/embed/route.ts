import { type NextRequest, NextResponse } from "next/server";
import {
  calendarTicks,
  formatAxisTick,
  formatCompactStars,
  getStarChartLook,
  niceStarTicks,
  withAlpha,
} from "@/components/charts/star-chart-look";
import type { StarDataPoint } from "@/lib/github";
import { getRepoData } from "@/lib/repo-cache";
import { texturizeEstimatedHistory } from "@/lib/star-history-texture";
import { defaultTheme, themes } from "@/lib/themes";

const EMBED_SERIES_POINTS = 240;
const EMBED_WINDOW_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Headroom above the line, matching the live chart's y-domain. */
const Y_HEADROOM = 1.1;
const FONT = "Geist, Inter, Segoe UI, Arial";

/**
 * The most recent `days` of history. Histories may be daily, weekly, or a
 * sparse estimate, so the window is cut by date rather than point count. The
 * last point before the cutoff is kept as the starting anchor.
 */
function recentWindow(points: StarDataPoint[], days: number) {
  const last = points.at(-1);
  if (!last) {
    return points;
  }
  const cutoffMs = new Date(last.date).getTime() - days * DAY_MS;
  const anchorIndex = points.findLastIndex(
    (point) => new Date(point.date).getTime() <= cutoffMs
  );
  return anchorIndex <= 0 ? points : points.slice(anchorIndex);
}

/**
 * The sparkline spaces points evenly by index, so any series with uneven
 * spacing (weekly points plus today, textured hour/day buckets) must be
 * resampled on an even time grid first. Step semantics (carry the last
 * known value) keep jumps as jumps.
 */
function resampleByTime(points: StarDataPoint[], count: number) {
  const first = points[0];
  const last = points.at(-1);
  if (!(first && last) || points.length < 2) {
    return points.map((point) => point.stars);
  }
  const startMs = new Date(first.date).getTime();
  const endMs = new Date(last.date).getTime();
  if (
    !(Number.isFinite(startMs) && Number.isFinite(endMs)) ||
    endMs <= startMs
  ) {
    return points.map((point) => point.stars);
  }

  const values: number[] = [];
  let cursor = 0;
  for (let index = 0; index < count; index += 1) {
    const t = startMs + ((endMs - startMs) * index) / (count - 1);
    while (
      cursor + 1 < points.length &&
      new Date(points[cursor + 1].date).getTime() <= t
    ) {
      cursor += 1;
    }
    values.push(points[cursor].stars);
  }
  return values;
}

function formatStars(n: number) {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)}M`;
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1)}k`;
  }
  return n.toString();
}

function esc(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildSparkline(
  values: number[],
  width: number,
  height: number,
  top: number
) {
  if (values.length < 2) {
    return { area: "", first: "", last: "", line: "" };
  }
  const min = 0;
  const range = Math.max(1, top - min);

  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - ((v - min) / range) * height;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const line = points.join(" ");

  const area = `${line} ${width},${height} 0,${height}`;

  return { area, first: points[0] ?? "", last: points.at(-1) ?? "", line };
}

type Look = ReturnType<typeof getStarChartLook>;

function yAxisSvg(
  dataMax: number,
  scaleY: (value: number) => number,
  plotW: number,
  look: Look
) {
  return niceStarTicks(dataMax)
    .map((tick) => {
      const y = scaleY(tick).toFixed(1);
      const grid =
        tick > 0
          ? `<line x1="0" y1="${y}" x2="${plotW}" y2="${y}" stroke="${look.gridColor}"/>`
          : "";
      return `${grid}<text x="-10" y="${(scaleY(tick) + 3.5).toFixed(1)}" text-anchor="end" fill="${look.labelColor}" font-family="${FONT}" font-size="10">${formatCompactStars(tick)}</text>`;
    })
    .join("\n    ");
}

/** Calendar-aligned date labels (e.g. "Sep 14") under the plot. */
function xAxisSvg(
  series: StarDataPoint[],
  plotW: number,
  plotH: number,
  look: Look
) {
  const startMs = new Date(series[0]?.date ?? 0).getTime();
  const endMs = new Date(series.at(-1)?.date ?? 0).getTime();
  if (!(endMs > startMs)) {
    return "";
  }
  const { grain, ticks } = calendarTicks(new Date(startMs), new Date(endMs), 6);
  return ticks
    .map((date, index) => {
      const x = ((date.getTime() - startMs) / (endMs - startMs)) * plotW;
      return `<text x="${x.toFixed(1)}" y="${plotH + 20}" text-anchor="middle" fill="${look.labelColor}" font-family="${FONT}" font-size="10">${esc(formatAxisTick(date, grain, index === 0))}</text>`;
    })
    .join("\n    ");
}

/** Latest point: haloed dot plus a value tag, like the live chart. */
function endMarkerSvg(
  last: string,
  stars: number,
  color: string,
  theme: { background: string },
  look: Look
) {
  const [x, y] = last.split(",").map(Number);
  const label = formatCompactStars(stars);
  const width = label.length * 7 + 14;
  const fill = look.outlineTags ? theme.background : color;
  const stroke = look.outlineTags ? color : "none";
  const text = look.outlineTags ? color : look.tagText;
  return `<circle cx="${x}" cy="${y}" r="9" fill="${color}" opacity="0.22"/>
    <circle cx="${x}" cy="${y}" r="4.5" fill="${color}" stroke="${theme.background}" stroke-width="2"/>
    <rect x="${x + 12}" y="${y - 10}" width="${width}" height="20" rx="6" fill="${fill}" stroke="${stroke}"/>
    <text x="${x + 12 + width / 2}" y="${y + 4}" text-anchor="middle" fill="${text}" font-family="${FONT}" font-size="11" font-weight="700">${label}</text>`;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo") || "";
  const themeId = searchParams.get("theme") || defaultTheme;

  const [owner, name] = repo.split("/");
  if (!(owner && name)) {
    return new NextResponse("Missing repo=owner/repo", { status: 400 });
  }

  try {
    const { estimated, info, history } = await getRepoData(owner, name);
    const theme = themes[themeId] || themes[defaultTheme];

    const series = recentWindow(history, EMBED_WINDOW_DAYS);
    const values = resampleByTime(
      estimated ? texturizeEstimatedHistory(info.fullName, series) : series,
      EMBED_SERIES_POINTS
    );

    const plotX = 44;
    const plotY = 98;
    const plotW = 590;
    const plotH = 260;

    const dataMax = Math.max(1, ...values);
    const yTop = dataMax * Y_HEADROOM;
    const { line, area, first, last } = buildSparkline(
      values,
      plotW,
      plotH,
      yTop
    );
    const look = getStarChartLook(theme);
    const color = theme.lineColors[0];
    const scaleY = (value: number) => plotH - (value / yTop) * plotH;

    const yTicks = yAxisSvg(dataMax, scaleY, plotW, look);
    const xTicks = xAxisSvg(series, plotW, plotH, look);
    const endMarker = endMarkerSvg(last, info.stars, color, theme, look);
    const glow =
      look.glowOpacity > 0 && line
        ? `<polyline points="${line}" fill="none" filter="url(#glow)" opacity="${look.glowOpacity}" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
        : "";
    const surface =
      look.surfaceGlow > 0
        ? `<rect x="0" y="0" width="700" height="420" fill="url(#surface)" rx="14"/>`
        : "";

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="700" height="420" viewBox="0 0 700 420" role="img" aria-label="RepoStars embed for ${esc(info.fullName)}${estimated ? " (estimated history)" : ""}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="${look.fillTop.toFixed(2)}"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="surface" cx="0.88" cy="-0.1" r="0.8">
      <stop offset="0%" stop-color="${color}" stop-opacity="${look.surfaceGlow}"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
    <filter id="glow" filterUnits="userSpaceOnUse" x="-30" y="-30" width="${plotW + 60}" height="${plotH + 31}">
      <feGaussianBlur stdDeviation="${look.glowBlur}"/>
    </filter>
  </defs>

  <rect x="0" y="0" width="700" height="420" fill="${theme.background}" rx="14"/>
  ${surface}
  <rect x="0.5" y="0.5" width="699" height="419" fill="none" stroke="${withAlpha(theme.textColor, 0.16)}" rx="13.5"/>

  <text x="22" y="36" fill="${theme.tooltipText}" font-family="${FONT}" font-size="17" font-weight="600">${esc(info.fullName)}</text>

  <text x="678" y="37" text-anchor="end" fill="${color}" font-family="${FONT}" font-size="20" font-weight="700">★ ${formatStars(info.stars)}</text>

  ${estimated ? `<text x="22" y="64" fill="${theme.textColor}" font-family="${FONT}" font-size="12" opacity="0.82">Estimated history · current total exact</text>` : ""}

  <g transform="translate(${plotX},${plotY})">
    ${yTicks}
    <line x1="0" y1="${plotH + 0.5}" x2="${plotW}" y2="${plotH + 0.5}" stroke="${look.baselineColor}"/>

    ${line ? `<polygon points="${area}" fill="url(#g)"/>` : ""}
    ${glow}
    ${line ? `<polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
    ${first ? endMarker : ""}

    ${xTicks}
  </g>

  <text x="676" y="402" text-anchor="end" fill="${look.labelColor}" font-family="${FONT}" font-size="12">Powered by repostars.dev</text>
</svg>`;

    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (e) {
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="640" height="180"><rect width="100%" height="100%" fill="#111"/><text x="20" y="40" fill="#fff" font-family="Arial" font-size="18">RepoStars embed error</text><text x="20" y="70" fill="#aaa" font-family="Arial" font-size="14">${esc(
        e instanceof Error ? e.message : "Unknown error"
      )}</text></svg>`,
      {
        status: 200,
        headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, s-maxage=60",
        },
      }
    );
  }
}
