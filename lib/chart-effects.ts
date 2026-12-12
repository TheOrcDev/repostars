/**
 * Which Bklit shader effect (if any) lights each theme's live chart.
 *
 * The effect only runs in the browser: it rides the chart's reveal, fades,
 * and wakes again around the hovered point. Server images (`/api/og`,
 * `/api/export`, `/api/embed`) render through Satori and never see it.
 *
 * Kept free of the shader code itself so the map stays cheap to import and
 * easy to test; `components/charts/star-chart-effect.tsx` does the loading.
 */

/** Mirrors `SHADER_REVEAL_EFFECTS` in `components/charts/shader-reveal`. */
export type ChartEffectName =
  | "aurora"
  | "strings"
  | "electric"
  | "glitch"
  | "matrix";

type FourColors = [string, string, string, string];

export interface ChartEffectConfig {
  /**
   * `plus-lighter` adds light and suits dark surfaces; light themes use
   * `normal`, or the light washes out against the white.
   */
  blend: "plus-lighter" | "normal" | "screen";
  effect: ChartEffectName;
  /** Light the area fill too, not only the line. Default true. */
  fill?: boolean;
  /** Halftone dot cell, px (0 = off). Used for the pixel-art look. */
  halftone?: number;
  /** Overall brightness, 1 = Bklit default. */
  intensity: number;
  /** Bklit palette name, `"series"` (each line's own colour) or 4 colours. */
  palette: "siri" | "aurora" | "ember" | "series" | FourColors;
  /** Iridescent wash through the area fill (0–1). */
  wash?: number;
}

const dark = (
  effect: ChartEffectName,
  palette: ChartEffectConfig["palette"],
  extra: Partial<ChartEffectConfig> = {}
): ChartEffectConfig => ({
  blend: "plus-lighter",
  effect,
  intensity: 1,
  palette,
  ...extra,
});

const light = (
  effect: ChartEffectName,
  palette: ChartEffectConfig["palette"],
  extra: Partial<ChartEffectConfig> = {}
): ChartEffectConfig => ({
  blend: "normal",
  effect,
  intensity: 0.7,
  palette,
  wash: 0.3,
  ...extra,
});

/**
 * One entry per theme in `lib/themes.ts` (`null` = no effect, on purpose).
 * A test keeps the two lists in step.
 */
export const chartEffects: Record<string, ChartEffectConfig | null> = {
  dark: dark("aurora", "siri"),
  light: light("aurora", "series"),
  neon: dark("electric", ["#00e5ff", "#ff2afc", "#39ff14", "#ffe600"]),
  // Minimal is about restraint: no light show.
  minimal: null,
  // Pixel screen: glitch tears on a coarse halftone, in the line's own colour.
  // Line only (no fill wash) and short-lived (reveal + hover), so the stepped
  // lines stay readable.
  "8bit": dark("glitch", "series", {
    fill: false,
    halftone: 4,
    intensity: 0.7,
  }),
  sunset: dark("aurora", ["#ff6b6b", "#f06595", "#ffe66d", "#ff9a3c"]),
  ocean: dark("strings", "aurora"),
  candy: light("strings", ["#ec4899", "#f0abfc", "#0ea5e9", "#f472b6"]),
  forest: dark("strings", ["#22c55e", "#4ade80", "#a3e635", "#d9f99d"]),
  // Glyph rain in phosphor green; dimmer so the green text stays legible.
  terminal: dark("matrix", ["#33ff33", "#00aa00", "#66ff66", "#00ff99"], {
    intensity: 0.75,
    wash: 0.25,
  }),
  lava: dark("aurora", "ember", { wash: 0.7 }),
  arctic: light("aurora", "aurora"),
  copper: dark("electric", "ember", { intensity: 0.85 }),
  synthwave: dark("glitch", ["#ff2afc", "#00e5ff", "#ff6e27", "#ffe600"]),
  sakura: dark("aurora", ["#ff8fa3", "#ffd6e0", "#f472b6", "#c084fc"]),
  // Silver light only, to keep noir monochrome.
  noir: dark("strings", ["#f5f5f5", "#a3a3a3", "#e5e5e5", "#737373"], {
    intensity: 0.7,
  }),
  espresso: dark("strings", ["#c8956c", "#f0e0d0", "#fbbf24", "#d4956a"], {
    intensity: 0.85,
  }),
  // Warm paper: the plain chart reads best.
  dune: null,
  grape: dark("aurora", "siri"),
  aurora: dark("aurora", "aurora", { wash: 0.7 }),
};

export function getChartEffect(themeId: string): ChartEffectConfig | null {
  return chartEffects[themeId] ?? null;
}
