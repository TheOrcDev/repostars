import type { ChartTheme } from "@/lib/themes";

/**
 * Visual tokens for the star chart, derived from a `ChartTheme`.
 *
 * Themes only describe colours; how strongly a line glows, how deep the area
 * fill runs and how faint the grid sits depend on whether the surface is
 * light or dark and on a few themes with a character of their own. Keeping
 * the rules here (pure, no React) lets the live chart and the Satori server
 * images share them, and keeps them testable.
 */

const HEX_SHORT = /^#([0-9a-f]{3})$/i;
const HEX_LONG = /^#([0-9a-f]{6})$/i;
const TRAILING_ZEROS = /\.0+$/;
const LIGHT_SURFACE_LUMINANCE = 0.5;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const YEAR_MS = 365 * DAY_MS;

export interface StarChartLook {
  /** Baseline (zero line) colour, a touch stronger than the grid. */
  baselineColor: string;
  /** Area gradient opacity at the line, for one series. */
  fillTop: number;
  /** Blur radius of the line glow (0 = no glow). */
  glowBlur: number;
  /** Opacity of the line glow. */
  glowOpacity: number;
  /** Hairline colour of the value grid. */
  gridColor: string;
  isLight: boolean;
  /** Muted label colour for axis ticks. */
  labelColor: string;
  /** Outline value tags instead of filled ones (Terminal's phosphor look). */
  outlineTags: boolean;
  /** Soft wash of the lead colour behind the plot (0 = none). */
  surfaceGlow: number;
  /** Text colour on a filled value tag. */
  tagText: string;
}

function expandHex(color: string): string | null {
  const short = HEX_SHORT.exec(color);
  if (short) {
    const [r, g, b] = short[1];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return HEX_LONG.test(color) ? color : null;
}

/** `#rrggbb` + alpha as `#rrggbbaa`; non-hex colours pass through. */
export function withAlpha(color: string, alpha: number): string {
  const hex = expandHex(color);
  if (!hex) {
    return color;
  }
  const channel = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return `${hex}${channel.toString(16).padStart(2, "0")}`;
}

/** Relative luminance (0–1) of a hex colour; 0 for anything else. */
export function luminance(color: string): number {
  const hex = expandHex(color);
  if (!hex) {
    return 0;
  }
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.039_28 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightTheme(theme: ChartTheme): boolean {
  return luminance(theme.background) > LIGHT_SURFACE_LUMINANCE;
}

export function getStarChartLook(theme: ChartTheme): StarChartLook {
  const isLight = isLightTheme(theme);
  const terminal = theme.id === "terminal";
  const minimal = theme.id === "minimal";

  let glowOpacity = isLight ? 0.22 : 0.55;
  if (terminal) {
    glowOpacity = 0.85;
  } else if (minimal) {
    glowOpacity = 0;
  }

  let surfaceGlow = isLight ? 0.05 : 0.1;
  if (minimal) {
    surfaceGlow = 0;
  }

  return {
    baselineColor: withAlpha(theme.textColor, isLight ? 0.32 : 0.3),
    fillTop: minimal
      ? 0
      : Math.min(0.42, Math.max(0.16, theme.areaOpacity * 3)),
    glowBlur: isLight ? 5 : 7,
    glowOpacity,
    gridColor: withAlpha(theme.textColor, isLight ? 0.14 : 0.13),
    isLight,
    labelColor: withAlpha(theme.textColor, terminal ? 0.85 : 0.78),
    outlineTags: terminal,
    surfaceGlow,
    tagText: isLight ? "#ffffff" : theme.background,
  };
}

/** Plot margins of the landing preview chart (live and server-drawn). */
export const PREVIEW_MARGIN = { top: 18, right: 60, bottom: 34, left: 42 };

/** Line width: one repo gets a slightly bolder stroke. */
export function starStrokeWidth(seriesCount: number) {
  return seriesCount === 1 ? 2.5 : 2.25;
}

/** Value tags at the end of each line. */
export const END_TAG = {
  charWidth: 6.7,
  gap: 23,
  height: 20,
  offset: 12,
  padding: 14,
} as const;

export function endTagWidth(label: string) {
  return label.length * END_TAG.charWidth + END_TAG.padding;
}

/** Tag centres, spread so none overlap inside a plot `innerHeight` tall. */
export function endTagYs(ys: number[], innerHeight: number) {
  return spreadLabels(
    ys,
    END_TAG.gap,
    END_TAG.height / 2 - 6,
    innerHeight - END_TAG.height / 2 + 6
  );
}

/** Y ticks for a domain padded 10% above the tallest series. */
export function starYTicks(domainTop: number, target = 4) {
  return niceStarTicks(domainTop / 1.1, target).filter(
    (tick) => tick <= domainTop
  );
}

/** Minimum spacing of x labels; the axis fits `innerWidth / 78` of them. */
export const X_LABEL_MIN_SPACING = 78;
/** Labels this close to an edge anchor to it instead of centring. */
export const X_LABEL_EDGE = 26;

export function maxXTicks(innerWidth: number) {
  return Math.max(2, Math.floor(innerWidth / X_LABEL_MIN_SPACING));
}

/**
 * Fill opacity for one series in a compare. Overlapping translucent fills
 * turn muddy, so each extra repo thins every fill; one repo gets the full
 * gradient.
 */
export function seriesFillOpacity(look: StarChartLook, seriesCount: number) {
  if (seriesCount <= 1) {
    return look.fillTop;
  }
  return look.fillTop / Math.sqrt(seriesCount * 1.6);
}

/**
 * Compact star counts for axes and tags: `950`, `1.2k`, `12k`, `190k`,
 * `1.5M`. Trailing `.0` is dropped (`200k`, not `200.0k`).
 */
export function formatCompactStars(value: number): string {
  const abs = Math.abs(value);
  const trim = (n: number, digits: number) =>
    n.toFixed(digits).replace(TRAILING_ZEROS, "");
  if (abs >= 1_000_000) {
    return `${trim(value / 1_000_000, abs >= 10_000_000 ? 0 : 1)}M`;
  }
  if (abs >= 1000) {
    return `${trim(value / 1000, abs >= 100_000 ? 0 : 1)}k`;
  }
  return Math.round(value).toString();
}

/** Round "nice" y ticks (integers only: stars are whole). */
export function niceStarTicks(max: number, target = 4): number[] {
  if (!(max > 0)) {
    return [0];
  }
  const rough = max / target;
  const power = 10 ** Math.floor(Math.log10(rough));
  const fraction = rough / power;
  let niceFraction = 10;
  if (fraction <= 1) {
    niceFraction = 1;
  } else if (fraction <= 2) {
    niceFraction = 2;
  } else if (fraction <= 2.5) {
    niceFraction = 2.5;
  } else if (fraction <= 5) {
    niceFraction = 5;
  }
  const step = Math.max(1, niceFraction * power);
  const ticks: number[] = [];
  for (let value = 0; value <= max + 1e-9; value += step) {
    ticks.push(Math.round(value));
  }
  return [...new Set(ticks)];
}

export type TimeAxisGrain = "hour" | "day" | "month" | "year";

/** Which calendar unit the x-axis labels speak in, from the visible span. */
export function timeAxisGrain(spanMs: number): TimeAxisGrain {
  if (spanMs <= 3 * DAY_MS) {
    return "hour";
  }
  if (spanMs <= 120 * DAY_MS) {
    return "day";
  }
  if (spanMs <= 2.5 * YEAR_MS) {
    return "month";
  }
  return "year";
}

const hourFmt = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  timeZone: "UTC",
});
const dayFmt = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const monthFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
const monthYearFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** Axis label for a tick; years appear wherever a reader would need them. */
export function formatAxisTick(
  date: Date,
  grain: TimeAxisGrain,
  isFirst: boolean
): string {
  switch (grain) {
    case "hour":
      return date.getUTCHours() === 0 || isFirst
        ? dayFmt.format(date)
        : hourFmt.format(date);
    case "day":
      return dayFmt.format(date);
    case "month":
      return date.getUTCMonth() === 0 || isFirst
        ? monthYearFmt.format(date)
        : monthFmt.format(date);
    default:
      return String(date.getUTCFullYear());
  }
}

/**
 * Calendar-aligned x ticks between `start` and `end` (UTC): whole years,
 * quarters/months, days or hours, thinned to at most `maxTicks`.
 */
export function calendarTicks(start: Date, end: Date, maxTicks: number) {
  const startMs = start.getTime();
  const endMs = end.getTime();
  const span = endMs - startMs;
  const grain = timeAxisGrain(span);
  const limit = Math.max(2, maxTicks);
  const candidates: Date[] = [];

  if (grain === "year") {
    const first = start.getUTCFullYear() + 1;
    for (let year = first; year <= end.getUTCFullYear(); year++) {
      candidates.push(new Date(Date.UTC(year, 0, 1)));
    }
  } else if (grain === "month") {
    const cursor = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)
    );
    while (cursor.getTime() <= endMs) {
      candidates.push(new Date(cursor));
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
  } else {
    const unit = grain === "hour" ? HOUR_MS : DAY_MS;
    const steps = grain === "hour" ? [1, 3, 6, 12, 24] : [1, 2, 7, 14, 28];
    const stepUnits =
      steps.find((step) => span / (step * unit) <= limit) ?? steps.at(-1) ?? 1;
    const step = stepUnits * unit;
    for (let t = Math.ceil(startMs / step) * step; t <= endMs; t += step) {
      candidates.push(new Date(t));
    }
  }

  // Thin evenly-indexed candidates (keeps quarter / multi-year rhythm).
  let stride = 1;
  while (Math.ceil(candidates.length / stride) > limit) {
    stride += 1;
  }
  if (grain === "month" && stride > 1) {
    // Prefer quarters / half-years so the labels land on Jan, Apr, Jul, Oct.
    stride = [3, 6, 12].find((s) => s >= stride) ?? stride;
    const aligned = candidates.filter(
      (date) => date.getUTCMonth() % stride === 0
    );
    return { grain, ticks: aligned };
  }
  return {
    grain,
    ticks: candidates.filter((_, index) => index % stride === 0),
  };
}

/**
 * Spread end-of-line tags vertically so none overlap: sort by y, push each
 * down past its neighbour, then pull the stack back inside `[min, max]`.
 */
export function spreadLabels(
  ys: number[],
  gap: number,
  min: number,
  max: number
): number[] {
  const order = ys.map((y, index) => ({ index, y })).sort((a, b) => a.y - b.y);
  const placed = order.map(({ y }) => y);
  for (let i = 1; i < placed.length; i++) {
    placed[i] = Math.max(placed[i], placed[i - 1] + gap);
  }
  const overflow = (placed.at(-1) ?? 0) - max;
  if (overflow > 0) {
    for (let i = placed.length - 1; i >= 0; i--) {
      const limit = i === placed.length - 1 ? max : placed[i + 1] - gap;
      placed[i] = Math.min(placed[i], limit);
    }
  }
  if ((placed[0] ?? 0) < min) {
    placed[0] = min;
    for (let i = 1; i < placed.length; i++) {
      placed[i] = Math.max(placed[i], placed[i - 1] + gap);
    }
  }
  const result: number[] = ys.slice();
  for (const [rank, { index }] of order.entries()) {
    result[index] = placed[rank];
  }
  return result;
}

/** Tooltip date: always with the year, plus the hour for very young repos. */
export function formatTooltipDate(date: Date, spanMs: number): string {
  if (timeAxisGrain(spanMs) === "hour") {
    return date.toLocaleString("en-US", {
      day: "numeric",
      hour: "numeric",
      month: "short",
      timeZone: "UTC",
      year: "numeric",
    });
  }
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });
}
