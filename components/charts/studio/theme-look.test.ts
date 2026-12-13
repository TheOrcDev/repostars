import { createLoader } from "nuqs/server";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { themeIds, themes } from "@/lib/themes";
import { getStarChartLook } from "../star-chart-look";
import { Artwork, chartFont } from "./artwork";
import { buildModel } from "./model";
import { studioParams } from "./options";

const parse = createLoader(studioParams);
/** A series area painted with its gradient (`url(#…0)`, `url(#…1)`). */
const AREA_FILL = /fill="url\(#[^"]*\d\)"/;
const data = [
  { date: "2025-01-01", stars: 0 },
  { date: "2025-02-01", stars: 1300 },
  { date: "2025-03-01", stars: 1500 },
];
const repos = [
  { name: "a/foo", estimated: false, data },
  { name: "b/bar", estimated: false, data },
];

function draw(themeId: string, query = "", standalone = false) {
  const model = buildModel(repos, themes[themeId], parse(query), 960, 520);
  return renderToStaticMarkup(createElement(Artwork, { model, standalone }));
}

describe("studio keeps every theme's look", () => {
  it("draws all 20 themes with their own surface, label ink and lines", () => {
    expect(themeIds).toHaveLength(20);
    for (const id of themeIds) {
      const theme = themes[id];
      const svg = draw(id);
      expect(svg).toContain(`fill="${theme.background}"`);
      expect(svg).toContain(`fill="${getStarChartLook(theme).labelColor}"`);
      expect(svg).toContain(`stroke="${theme.lineColors[0]}"`);
    }
  });

  it("keeps Minimal flat: no fill, glow or surface wash", () => {
    const svg = draw("minimal");
    expect(svg).not.toContain("sky)");
    expect(svg).not.toContain('stroke-width="10"');
    expect(svg).not.toMatch(AREA_FILL);
  });

  it("keeps Terminal's face, scanlines and outlined tags", () => {
    const svg = draw("terminal");
    expect(svg).toContain("Courier New");
    expect(svg).toContain("scan)");
    expect(getStarChartLook(themes.terminal).outlineTags).toBe(true);
    expect(getStarChartLook(themes.dark).outlineTags).toBe(false);
  });

  it("layers studio styles over the theme instead of replacing it", () => {
    const steps = draw("ocean", "?style=steps");
    expect(steps).toContain(`fill="${themes.ocean.background}"`);
    expect(steps).toContain(`stroke="${themes.ocean.lineColors[0]}"`);
    const line = draw("sunset", "?style=line");
    expect(line).not.toMatch(AREA_FILL);
  });

  it("uses the chart font live and a system face in files", () => {
    expect(chartFont(themes.dark)).toContain("var(--font-chart)");
    expect(chartFont(themes.dark, true)).not.toContain("var(");
    expect(draw("dark", "", true)).not.toContain("var(");
    expect(chartFont(themes["8bit"])).toContain("Press Start 2P");
  });
});
