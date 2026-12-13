import { createLoader, createSerializer } from "nuqs/server";
import { describe, expect, it } from "vitest";
import { themes } from "@/lib/themes";
import { buildModel, timeline } from "./model";
import { lineColors, recordingType, sizes, studioParams } from "./options";

const parse = createLoader(studioParams);
const serialize = createSerializer(studioParams);
const data = [
  { date: "2025-01-01", stars: 0 },
  { date: "2025-02-01", stars: 1300 },
  { date: "2025-03-01", stars: 1500 },
];
const repos = [
  { name: "a/foo", estimated: false, data },
  {
    name: "b/bar",
    estimated: false,
    data: data.map((point) => ({
      ...point,
      date: point.date.replace("2025", "2026"),
    })),
  },
];
describe("studio links", () => {
  it("round trips presentation, overrides, framing and playback", () => {
    const settings = parse(
      "?style=steps&palette=ember&colors=a/foo:ff0099,b/bar:ffeedd&span=1y&scale=log&align=launch&grid=false&marks=true&ratio=9:16&duration=15&zoom=200-800"
    );
    expect(settings.colors).toEqual({ "a/foo": "ff0099", "b/bar": "ffeedd" });
    expect(settings.zoom).toEqual([200, 800]);
    expect(parse(serialize(settings))).toEqual(settings);
    expect(serialize(parse(""))).toBe("");
  });
  it("rejects malformed, unordered and unsafe parameters", () => {
    for (const zoom of ["0-1001", "10-0", "0-0", "a-b", "-5-6"]) {
      expect(
        parse(
          `?style=html&duration=500&ratio=huge&colors=org/repo:url(bad)&zoom=${zoom}`
        )
      ).toEqual(parse(""));
    }
  });
  it("keeps overrides with the repository after reorder", () => {
    expect(
      lineColors(["b/bar", "a/foo"], themes.dark, parse("?colors=a/foo:ff0099"))
    ).toEqual([themes.dark.lineColors[0], "#ff0099"]);
  });
});
describe("plot", () => {
  it("compares the same first month from launch", () => {
    const { start, end, series } = timeline(
      repos,
      parse("?align=launch&span=30d")
    );
    expect(start).toBe(0);
    expect(end).toBe(30 * 86_400_000);
    expect(series[1].value(end)).toBe(series[0].value(end));
  });
  it("zooms within the selected period and uses step samples", () => {
    const { start, end, series } = timeline(
      repos,
      parse("?span=30d&zoom=500-1000&style=steps")
    );
    expect(end - start).toBe(15 * 86_400_000);
    expect(series[1].value(start)).toBe(1300);
  });
  it("spaces logarithmic ticks across a zoomed nonzero domain", () => {
    const series = {
      ...repos[0],
      data: [
        { date: "2025-01-01", stars: 1000 },
        { date: "2025-02-01", stars: 1100 },
        { date: "2025-03-01", stars: 11_000 },
      ],
    };
    const m = buildModel(
      [series],
      themes.light,
      parse("?span=30d&scale=log"),
      800,
      500
    );
    expect(m.y.domain()[0]).toBeGreaterThan(0);
    expect(m.ticks).toHaveLength(6);
    for (const [i, tick] of m.ticks.entries()) {
      const target = m.box.bottom - ((m.box.bottom - m.box.top) * i) / 5;
      expect(Math.abs(m.y(tick) - target)).toBeLessThan(1);
    }
  });
  it("keeps zero finite and avoids milestones for estimates", () => {
    const m = buildModel(
      [repos[0], { ...repos[1], estimated: true }],
      themes.light,
      parse("?marks=true&scale=log"),
      390,
      460
    );
    expect(m.lines[0].milestone?.mark).toBe(1000);
    expect(m.lines[1].milestone).toBeNull();
    expect(m.y(0)).toBe(m.box.bottom);
    expect(
      buildModel([{ ...repos[0], data: [] }], themes.light, parse(""), 390, 420)
        .lines[0].path
    ).toBe("");
  });
});
describe("downloads", () => {
  it("uses even canvas dimensions at the requested ratio", () => {
    for (const [ratio, [width, height]] of Object.entries(sizes)) {
      const [w, h] = ratio.split(":").map(Number);
      expect(width * h).toBe(height * w);
      expect((width % 2) + (height % 2)).toBe(0);
    }
  });
  it("only offers MP4 with explicit H.264 support", () => {
    expect(
      recordingType((type) => type === "video/mp4", "mp4")
    ).toBeUndefined();
    expect(recordingType((type) => type.endsWith("avc1"), "mp4")).toBe(
      "video/mp4;codecs=avc1"
    );
  });
  it("prefers VP9 and handles missing WebM support", () => {
    expect(recordingType(() => true)).toBe("video/webm;codecs=vp9");
    expect(recordingType((type) => type.endsWith("vp8"))).toBe(
      "video/webm;codecs=vp8"
    );
    expect(recordingType(() => false)).toBeUndefined();
  });
});
