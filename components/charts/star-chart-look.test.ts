import { describe, expect, it } from "vitest";
import { themes } from "@/lib/themes";
import {
  calendarTicks,
  formatAxisTick,
  formatCompactStars,
  formatTooltipDate,
  getStarChartLook,
  isLightTheme,
  niceStarTicks,
  seriesFillOpacity,
  spreadLabels,
  timeAxisGrain,
  withAlpha,
} from "./star-chart-look";

const DAY = 24 * 60 * 60 * 1000;

describe("formatCompactStars", () => {
  it("drops trailing .0 and keeps whole stars below 1k", () => {
    expect(formatCompactStars(0)).toBe("0");
    expect(formatCompactStars(950)).toBe("950");
    expect(formatCompactStars(1200)).toBe("1.2k");
    expect(formatCompactStars(3000)).toBe("3k");
    expect(formatCompactStars(55_153)).toBe("55.2k");
    expect(formatCompactStars(200_000)).toBe("200k");
    expect(formatCompactStars(190_046)).toBe("190k");
    expect(formatCompactStars(1_500_000)).toBe("1.5M");
  });
});

describe("niceStarTicks", () => {
  it("picks round steps up to the data maximum", () => {
    expect(niceStarTicks(190_046)).toEqual([0, 50_000, 100_000, 150_000]);
    expect(niceStarTicks(3016)).toEqual([0, 1000, 2000, 3000]);
  });

  it("never returns fractional stars", () => {
    expect(niceStarTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceStarTicks(0)).toEqual([0]);
  });
});

describe("timeAxisGrain and calendarTicks", () => {
  it("labels multi-year spans by year, not month and day", () => {
    const start = new Date("2022-10-17T00:00:00Z");
    const end = new Date("2026-12-13T00:00:00Z");
    const { grain, ticks } = calendarTicks(start, end, 8);
    expect(grain).toBe("year");
    expect(ticks.map((date) => formatAxisTick(date, grain, false))).toEqual([
      "2023",
      "2024",
      "2025",
      "2026",
    ]);
  });

  it("thins long histories to the tick budget", () => {
    const { ticks } = calendarTicks(
      new Date("2013-05-24T00:00:00Z"),
      new Date("2026-12-13T00:00:00Z"),
      5
    );
    expect(ticks.length).toBeLessThanOrEqual(5);
  });

  it("uses days for a first-week repo and hours for a first day", () => {
    expect(timeAxisGrain(5 * DAY)).toBe("day");
    expect(timeAxisGrain(DAY)).toBe("hour");
    const start = new Date("2026-12-08T00:00:00Z");
    const { grain, ticks } = calendarTicks(
      start,
      new Date("2026-12-13T00:00:00Z"),
      8
    );
    expect(grain).toBe("day");
    expect(formatAxisTick(ticks[0], grain, true)).toBe("Dec 8");
  });

  it("names the year on the first month tick and on January", () => {
    const { grain, ticks } = calendarTicks(
      new Date("2025-08-10T00:00:00Z"),
      new Date("2026-06-10T00:00:00Z"),
      12
    );
    expect(grain).toBe("month");
    const labels = ticks.map((date, index) =>
      formatAxisTick(date, grain, index === 0)
    );
    expect(labels[0]).toBe("Sep 2025");
    expect(labels).toContain("Jan 2026");
    expect(labels).toContain("Mar");
  });
});

describe("spreadLabels", () => {
  it("keeps every label and pushes overlapping ones apart", () => {
    const placed = spreadLabels([100, 110, 200, 215, 260], 24, 0, 400);
    const sorted = [...placed].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(24);
    }
    expect(placed[0]).toBe(100);
  });

  it("stays inside the bounds", () => {
    const placed = spreadLabels([395, 398, 399], 20, 0, 400);
    expect(Math.max(...placed)).toBeLessThanOrEqual(400);
    expect(Math.min(...placed)).toBeGreaterThanOrEqual(0);
  });
});

describe("theme look", () => {
  it("detects light surfaces", () => {
    expect(isLightTheme(themes.light)).toBe(true);
    expect(isLightTheme(themes.dune)).toBe(true);
    expect(isLightTheme(themes.dark)).toBe(false);
    expect(isLightTheme(themes.terminal)).toBe(false);
  });

  it("gives Minimal no glow or fill and Terminal outlined tags", () => {
    expect(getStarChartLook(themes.minimal).glowOpacity).toBe(0);
    expect(getStarChartLook(themes.minimal).fillTop).toBe(0);
    expect(getStarChartLook(themes.terminal).outlineTags).toBe(true);
  });

  it("thins fills as more repos are compared", () => {
    const look = getStarChartLook(themes.dark);
    expect(seriesFillOpacity(look, 1)).toBe(look.fillTop);
    expect(seriesFillOpacity(look, 5)).toBeLessThan(seriesFillOpacity(look, 2));
  });

  it("adds alpha to short and long hex colours", () => {
    expect(withAlpha("#888", 0.5)).toBe("#88888880");
    expect(withAlpha("#3b82f6", 1)).toBe("#3b82f6ff");
    expect(withAlpha("var(--x)", 0.5)).toBe("var(--x)");
  });
});

describe("formatTooltipDate", () => {
  it("always includes the year", () => {
    const date = new Date("2025-06-27T00:00:00Z");
    expect(formatTooltipDate(date, 3 * 365 * DAY)).toBe("Jun 27, 2025");
  });
});
