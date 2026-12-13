import { curveMonotoneX, line } from "d3-shape";
import {
  calendarTicks,
  endTagYs,
  formatAxisTick,
  formatCompactStars,
  PREVIEW_MARGIN,
  starYTicks,
  X_LABEL_EDGE,
  X_LABEL_MIN_SPACING,
} from "./star-chart-look";
import {
  getRepoSeriesKeys,
  mergeStarHistories,
  type RepoChartData,
} from "./star-history-data";
import { niceYDomain } from "./y-domain-utils";

/**
 * Geometry for the server-drawn landing chart (the "poster").
 *
 * The poster is drawn before any JavaScript runs, so it cannot measure its
 * box. Series paths live in a 1000×1000 box stretched over the plot area
 * (`preserveAspectRatio="none"`, non-scaling strokes): monotone curves keep
 * their shape under axis scaling, so they land on the same pixels as the
 * live chart at any width. Labels and end tags sit at percentage positions,
 * and container queries pick the x labels the live axis would show at the
 * plot's real width. Same data and rules as `StarChart`, so the swap to the
 * live chart is invisible.
 */

export const POSTER_BOX = 1000;
/** Smallest plot (245px tall preview) used to spread end tags. */
const MIN_INNER_HEIGHT = 245 - PREVIEW_MARGIN.top - PREVIEW_MARGIN.bottom;
/** Upper bound when searching for the widest x-axis label set. */
const MAX_TICK_SEARCH = 40;
/** Container name of the poster plot area (see `app/landing.css`). */
export const POSTER_CONTAINER = "example-plot";

export interface PosterXTick {
  /** Plot widths, as `maxXTicks` buckets, where this label shows. */
  buckets: number[];
  /** Plot widths below which the label anchors to the end / start edge. */
  endBelow: number;
  id: string;
  label: string;
  /** 0–100 across the plot. */
  left: number;
  startBelow: number;
}

export interface PosterGeometry {
  areas: string[];
  /** Container-query CSS that shows the right x labels at each width. */
  css: string;
  /** End of each line: 0–100 down the plot. */
  ends: number[];
  lines: string[];
  /** Offset (px) of each end tag from its line end, after spreading. */
  tagOffsets: number[];
  tags: string[];
  xTicks: PosterXTick[];
  yTicks: { label: string; top: number; value: number }[];
}

const round = (value: number) => Math.round(value * 10) / 10;

function xTickSets(start: Date, end: Date) {
  const widest = calendarTicks(start, end, Number.MAX_SAFE_INTEGER);
  const sets: { bucket: number; grain: string; ticks: Date[] }[] = [];
  for (let bucket = 2; bucket <= MAX_TICK_SEARCH; bucket++) {
    const { grain, ticks } = calendarTicks(start, end, bucket);
    sets.push({ bucket, grain, ticks });
    if (ticks.length === widest.ticks.length) {
      break;
    }
  }
  return sets;
}

/** Just under `px`, for "narrower than" queries without `<` in the CSS. */
const below = (px: number) => `${(round(px) - 0.02).toFixed(2)}px`;

/** Container query for plots whose `maxXTicks` equals `bucket`. */
function bucketQuery(bucket: number, last: number) {
  const min = bucket * X_LABEL_MIN_SPACING;
  const max = (bucket + 1) * X_LABEL_MIN_SPACING;
  if (bucket === 2) {
    return `(max-width:${below(max)})`;
  }
  return bucket === last
    ? `(min-width:${min}px)`
    : `(min-width:${min}px) and (max-width:${below(max)})`;
}

/**
 * Near an edge the live axis anchors a label to it instead of centring.
 * Only the nearer edge matters, below the width where it kicks in.
 */
function anchorRule(tick: PosterXTick): string[] {
  const nearStart = tick.left < 50;
  const limit = nearStart ? tick.startBelow : tick.endBelow;
  const anchor = nearStart ? "start" : "end";
  if (!Number.isFinite(limit)) {
    return [`[data-poster-plot] .${tick.id} text{text-anchor:${anchor}}`];
  }
  return [
    `@container ${POSTER_CONTAINER} (max-width:${below(limit)}){[data-poster-plot] .${tick.id} text{text-anchor:${anchor}}}`,
  ];
}

function buildXTicks(start: Date, end: Date) {
  const span = end.getTime() - start.getTime();
  const sets = xTickSets(start, end);
  const byLabel = new Map<string, PosterXTick>();
  for (const { bucket, grain, ticks } of sets) {
    for (const [index, date] of ticks.entries()) {
      const label = formatAxisTick(
        date,
        grain as Parameters<typeof formatAxisTick>[1],
        index === 0
      );
      const id = `${date.getTime()}-${label}`;
      const left =
        span > 0 ? ((date.getTime() - start.getTime()) / span) * 100 : 0;
      const tick = byLabel.get(id) ?? {
        buckets: [],
        endBelow:
          left >= 100
            ? Number.POSITIVE_INFINITY
            : (X_LABEL_EDGE * 100) / (100 - left),
        id: `x${byLabel.size}`,
        label,
        left: round(left),
        startBelow:
          left <= 0 ? Number.POSITIVE_INFINITY : (X_LABEL_EDGE * 100) / left,
      };
      tick.buckets.push(bucket);
      byLabel.set(id, tick);
    }
  }
  const xTicks = [...byLabel.values()].sort((a, b) => a.left - b.left);
  const last = sets.at(-1)?.bucket ?? 2;
  const scope = "[data-poster-plot]";
  const rules = sets.map(
    ({ bucket }) =>
      `@container ${POSTER_CONTAINER} ${bucketQuery(bucket, last)}{${scope} [data-x]:not([data-x~=b${bucket}]){display:none}}`
  );
  rules.push(...xTicks.flatMap(anchorRule));
  return { css: rules.join(""), xTicks };
}

export function buildPosterGeometry(
  series: RepoChartData[]
): PosterGeometry | null {
  const rows = mergeStarHistories(series);
  const keys = getRepoSeriesKeys(series);
  const first = rows[0]?.date;
  const last = rows.at(-1)?.date;
  if (!(first && last) || rows.length < 2) {
    return null;
  }

  let max = 0;
  for (const row of rows) {
    for (const key of keys) {
      max = Math.max(max, Number(row[key] ?? 0));
    }
  }
  // Same domain as the live chart: 10% above the tallest series, made nice.
  const top = niceYDomain([0, max > 0 ? max * 1.1 : 100])[1];
  const startMs = first.getTime();
  const spanMs = Math.max(1, last.getTime() - startMs);
  const x = (row: (typeof rows)[number]) =>
    round(((row.date.getTime() - startMs) / spanMs) * POSTER_BOX);
  const y = (value: number) => round((1 - value / top) * POSTER_BOX);

  const lines: string[] = [];
  const areas: string[] = [];
  for (const key of keys) {
    const value = (row: (typeof rows)[number]) => y(Number(row[key] ?? 0));
    lines.push(line(x, value).curve(curveMonotoneX)(rows) ?? "");
    // The line already runs x = 0 → 1000; close it along the baseline.
    const d = lines.at(-1) ?? "";
    areas.push(d ? `${d}L${POSTER_BOX},${POSTER_BOX}L0,${POSTER_BOX}Z` : "");
  }

  const latest = rows.at(-1) ?? rows[0];
  const endValues = keys.map((key) => Number(latest[key] ?? 0));
  const ends = endValues.map((value) => round((1 - value / top) * 100));
  const endPx = ends.map((pct) => (pct / 100) * MIN_INNER_HEIGHT);
  const tagYs = endTagYs(endPx, MIN_INNER_HEIGHT);

  const { css, xTicks } = buildXTicks(first, last);

  return {
    areas,
    css,
    ends,
    lines,
    tagOffsets: tagYs.map((tagY, i) => round(tagY - (endPx[i] ?? 0))),
    tags: endValues.map(formatCompactStars),
    xTicks,
    yTicks: starYTicks(top).map((value) => ({
      label: formatCompactStars(value),
      top: round(Math.max(0, Math.min(100, (1 - value / top) * 100))),
      value,
    })),
  };
}
