import { describe, expect, it } from "vitest";
import snapshot from "@/lib/example-snapshot.json";
import {
  buildPosterGeometry,
  POSTER_CONTAINER,
} from "./example-poster-geometry";
import {
  calendarTicks,
  formatAxisTick,
  maxXTicks,
  starYTicks,
} from "./star-chart-look";
import { mergeStarHistories, type RepoChartData } from "./star-history-data";
import { niceYDomain } from "./y-domain-utils";

const series: RepoChartData[] = [
  {
    data: [
      { date: "2023-01-01", stars: 0 },
      { date: "2024-06-01", stars: 40_000 },
      { date: "2026-12-01", stars: 190_054 },
    ],
    estimated: false,
    name: "a/one",
  },
  {
    data: [
      { date: "2022-10-01", stars: 0 },
      { date: "2026-12-01", stars: 150_730 },
    ],
    estimated: false,
    name: "b/two",
  },
];

const STARTS_AT_ORIGIN = /^M0,1000/;
const ESCAPED_CHARS = /[<>"']/;

/** The x labels a plot `width` px wide shows, per the generated CSS. */
function visibleLabels(
  geometry: NonNullable<ReturnType<typeof buildPosterGeometry>>,
  width: number
) {
  const bucket = Math.max(
    ...geometry.xTicks
      .flatMap((t) => t.buckets)
      .filter((b) => b <= maxXTicks(width))
  );
  return geometry.xTicks
    .filter((tick) => tick.buckets.includes(bucket))
    .map((tick) => tick.label);
}

describe("buildPosterGeometry", () => {
  const geometry = buildPosterGeometry(series);

  it("uses the live chart's nice y-domain and ticks", () => {
    expect(geometry).not.toBeNull();
    const rows = mergeStarHistories(series);
    const max = Math.max(
      ...rows.flatMap((row) => [Number(row["a/one"]), Number(row["b/two"])])
    );
    const top = niceYDomain([0, max * 1.1])[1];
    expect(geometry?.yTicks.map((t) => t.value)).toEqual(starYTicks(top));
    expect(geometry?.ends[0]).toBeCloseTo((1 - 190_054 / top) * 100, 1);
    expect(geometry?.tags).toEqual(["190k", "151k"]);
  });

  it("draws one line and one closed area per repo in the 1000 box", () => {
    expect(geometry?.lines).toHaveLength(2);
    expect(geometry?.areas[0]).toMatch(STARTS_AT_ORIGIN);
    expect(geometry?.lines[0]).toMatch(STARTS_AT_ORIGIN);
  });

  it("shows the same x labels as the live axis at each width", () => {
    if (!geometry) {
      throw new Error("no geometry");
    }
    const rows = mergeStarHistories(series);
    const start = rows[0].date;
    const end = rows.at(-1)?.date ?? start;
    for (const width of [160, 240, 320, 520, 868, 1200]) {
      const { grain, ticks } = calendarTicks(start, end, maxXTicks(width));
      const expected = ticks.map((date, i) =>
        formatAxisTick(date, grain, i === 0)
      );
      expect(visibleLabels(geometry, width)).toEqual(expected);
    }
  });

  it("emits container rules without characters React escapes", () => {
    expect(geometry?.css).toContain(`@container ${POSTER_CONTAINER}`);
    expect(geometry?.css).not.toMatch(ESCAPED_CHARS);
    for (const bucket of new Set(
      geometry?.xTicks.flatMap((tick) => tick.buckets)
    )) {
      expect(geometry?.css).toContain(`~=b${bucket}]`);
    }
  });

  it("returns null without at least two rows", () => {
    expect(buildPosterGeometry([])).toBeNull();
  });

  it("builds from the committed snapshot", () => {
    const fromSnapshot = buildPosterGeometry(snapshot.series);
    expect(fromSnapshot?.lines).toHaveLength(snapshot.series.length);
  });

  it("anchors ticks that land directly on the right edge at every width", () => {
    const newYear = buildPosterGeometry([
      {
        data: [
          { date: "2023-06-01", stars: 0 },
          { date: "2027-01-01", stars: 100_000 },
        ],
        estimated: false,
        name: "a/one",
      },
      {
        data: [
          { date: "2023-06-01", stars: 0 },
          { date: "2027-01-01", stars: 80_000 },
        ],
        estimated: false,
        name: "b/two",
      },
    ]);
    const edgeTick = newYear?.xTicks.find((t) => t.label === "2027");
    expect(edgeTick?.left).toBe(100);
    expect(newYear?.css).toContain(
      `[data-poster-plot] .${edgeTick?.id} text{text-anchor:end}`
    );
  });
});
