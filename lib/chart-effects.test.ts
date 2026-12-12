import { describe, expect, it } from "vitest";
import { SHADER_REVEAL_EFFECTS } from "@/components/charts/shader-reveal/effects";
import { chartEffects, getChartEffect } from "@/lib/chart-effects";
import { themeIds, themes } from "@/lib/themes";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

describe("chart effects", () => {
  it("decides an effect (or none) for every theme, and only for themes", () => {
    expect(Object.keys(chartEffects).sort()).toEqual([...themeIds].sort());
  });

  it("uses only effects the Bklit shader knows", () => {
    for (const config of Object.values(chartEffects)) {
      if (config) {
        expect(SHADER_REVEAL_EFFECTS).toContain(config.effect);
      }
    }
  });

  it("composites additively only on dark backgrounds", () => {
    for (const [id, config] of Object.entries(chartEffects)) {
      if (!config) {
        continue;
      }
      const hex = themes[id].background.slice(1);
      const channelSum = [0, 2, 4].reduce(
        (sum, start) => sum + Number.parseInt(hex.slice(start, start + 2), 16),
        0
      );
      const isLight = channelSum > 3 * 128;
      expect(config.blend === "normal").toBe(isLight);
    }
  });

  it("gives custom palettes four valid colours", () => {
    for (const config of Object.values(chartEffects)) {
      if (config && Array.isArray(config.palette)) {
        expect(config.palette).toHaveLength(4);
        for (const color of config.palette) {
          expect(color).toMatch(HEX_COLOR);
        }
      }
    }
  });

  it("keeps Terminal and 8-Bit dimmer than the default light", () => {
    expect(getChartEffect("terminal")?.intensity).toBeLessThan(1);
    expect(getChartEffect("8bit")?.intensity).toBeLessThan(1);
  });

  it("returns null for unknown themes", () => {
    expect(getChartEffect("not-a-theme")).toBeNull();
  });
});
