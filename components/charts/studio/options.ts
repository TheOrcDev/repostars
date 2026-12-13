import {
  createParser,
  type inferParserType,
  parseAsBoolean,
  parseAsStringLiteral,
} from "nuqs/server";
import type { ChartTheme } from "@/lib/themes";
import { isLightTheme } from "../star-chart-look";

export const styles = ["glow", "line", "steps", "hatch"] as const;
export const windows = ["30d", "90d", "1y", "3y", "all"] as const;
export const ratios = ["16:9", "1:1", "9:16"] as const;
export const palettes = ["theme", "lagoon", "orchid", "ember"] as const;
const swatches = {
  lagoon: [
    ["#047857", "#0369a1", "#b45309", "#6d28d9", "#be123c"],
    ["#43e4ba", "#65baff", "#ffca71", "#b396ff", "#fa7298"],
  ],
  orchid: [
    ["#7c3aed", "#be185d", "#0e7490", "#c2410c", "#4d7c0f"],
    ["#bd99ff", "#ff83be", "#61dff2", "#ff9966", "#c0ed82"],
  ],
  ember: [
    ["#c2410c", "#0f766e", "#a21caf", "#1d4ed8", "#a16207"],
    ["#ff874f", "#42d6cb", "#f579fa", "#8eaaff", "#ffe174"],
  ],
};
const colorEntry = /^[\w.-]+\/[\w.-]+:[\da-f]{6}$/i;
const colors = createParser<Record<string, string>>({
  eq: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  parse(raw) {
    const entries = raw.split(",");
    if (
      entries.length > 5 ||
      !entries.every((entry) => entry.length <= 148 && colorEntry.test(entry))
    ) {
      return null;
    }
    return Object.fromEntries(entries.map((entry) => entry.split(":")));
  },
  serialize(value) {
    return Object.entries(value)
      .map(([name, hex]) => `${name}:${hex}`)
      .join(",");
  },
});
const bounds = /^(\d{1,4})-(\d{1,4})$/;
const zoom = createParser<[number, number]>({
  parse(raw) {
    const match = bounds.exec(raw);
    if (!match) {
      return null;
    }
    const low = Number(match[1]);
    const high = Number(match[2]);
    return low < high && high <= 1000 ? [low, high] : null;
  },
  serialize: ([low, high]) => `${low}-${high}`,
  eq: (a, b) => a[0] === b[0] && a[1] === b[1],
});
export const studioParams = {
  zoom: zoom.withDefault([0, 1000]),
  style: parseAsStringLiteral(styles).withDefault("glow"),
  palette: parseAsStringLiteral(palettes).withDefault("theme"),
  colors: colors.withDefault({}),
  span: parseAsStringLiteral(windows).withDefault("all"),
  scale: parseAsStringLiteral(["linear", "log"] as const).withDefault("linear"),
  align: parseAsStringLiteral(["date", "launch"] as const).withDefault("date"),
  marks: parseAsBoolean.withDefault(false),
  grid: parseAsBoolean.withDefault(true),
  ratio: parseAsStringLiteral(ratios).withDefault("16:9"),
  duration: parseAsStringLiteral(["5", "10", "15"] as const).withDefault("10"),
};
export type Options = inferParserType<typeof studioParams>;
export function paletteColors(theme: ChartTheme, palette: Options["palette"]) {
  return palette === "theme"
    ? theme.lineColors
    : swatches[palette][isLightTheme(theme) ? 0 : 1];
}
export function lineColors(
  names: string[],
  theme: ChartTheme,
  options: Options
) {
  const base = paletteColors(theme, options.palette);
  return names.map((name, i) =>
    options.colors[name] ? `#${options.colors[name]}` : base[i % base.length]
  );
}
export const sizes = {
  "16:9": [1600, 900],
  "1:1": [1200, 1200],
  "9:16": [900, 1600],
} as const;
export type VideoFormat = "webm" | "mp4";
export type ExportFormat = "svg" | "png" | VideoFormat;
const codecs = {
  webm: ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"],
  mp4: [
    "video/mp4;codecs=avc1.42E020",
    "video/mp4;codecs=avc1",
    "video/mp4;codecs=h264",
  ],
};
export function recordingType(
  supported: (value: string) => boolean,
  format: VideoFormat = "webm"
) {
  return codecs[format].find(supported);
}
