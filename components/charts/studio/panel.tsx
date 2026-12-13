import {
  Download,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { toast } from "sonner";
import { saveChartFile } from "@/lib/save-chart-file";
import type { ChartTheme } from "@/lib/themes";
import { isLightTheme, withAlpha } from "../star-chart-look";
import type { RepoChartData } from "../star-history-data";
import {
  type ExportFormat,
  type Options,
  paletteColors,
  palettes,
  ratios,
  recordingType,
  sizes,
  styles,
  windows,
} from "./options";

type Change = (update: Partial<Options> | null) => void;
interface Props {
  colors: string[];
  options: Options;
  repos: RepoChartData[];
  set: Change;
  theme: ChartTheme;
}
const button =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50 aria-expanded:bg-foreground aria-expanded:text-background! aria-pressed:bg-foreground aria-pressed:text-background!";
const title = "mb-2 block text-xs font-medium text-muted-foreground";
const samples = {
  glow: "M1 22L17 14L27 17L45 4L55 7L72 1",
  line: "M1 22L17 14L27 17L45 4L55 7L72 1",
  steps: "M1 22H16V15H32V10H50V5H72",
  hatch: "M1 22L17 14L27 17L45 4L55 7L72 1",
};

function Customize({ options: o, set, repos, theme, colors }: Props) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <fieldset>
        <legend className={title}>Style</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {styles.map((style) => (
            <button
              aria-pressed={style === o.style}
              className="rounded-lg border p-1.5 text-xs capitalize hover:border-foreground/50 aria-pressed:ring-2 aria-pressed:ring-foreground"
              key={style}
              onClick={() => set({ style })}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="mb-1 w-full rounded"
                style={{ background: theme.background }}
                viewBox="-4 -5 80 36"
              >
                {style === "hatch" && (
                  <path
                    d="M14 18v10M20 16v12M26 18v10M32 14v14M38 10v18M44 6v22M50 7v21M56 8v20M62 6v22M68 4v24"
                    stroke={colors[0]}
                  />
                )}
                {style === "glow" && (
                  <path
                    d={`${samples[style]}V28H1Z`}
                    fill={colors[0]}
                    opacity=".35"
                  />
                )}
                <path
                  d={samples[style]}
                  fill="none"
                  stroke={colors[0]}
                  strokeWidth="2"
                />
              </svg>
              {style}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={title}>Palette</legend>
        <div className="grid grid-cols-2 gap-1.5">
          {palettes.map((palette) => (
            <button
              aria-pressed={o.palette === palette}
              className={`${button} capitalize`}
              key={palette}
              onClick={() => set({ palette, colors: {} })}
              type="button"
            >
              <span className="flex -space-x-0.5">
                {paletteColors(theme, palette)
                  .slice(0, 4)
                  .map((c) => (
                    <span
                      className="size-2.5 rounded-full"
                      key={c}
                      style={{ background: c }}
                    />
                  ))}
              </span>
              {palette}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={title}>Series colors</legend>
        <div className="flex flex-wrap gap-2">
          {repos.map(({ name }, i) => (
            <label
              className="flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-xs"
              key={name}
            >
              <input
                className="size-7 shrink-0 cursor-pointer"
                onChange={(event) => {
                  const next = Object.fromEntries(
                    repos
                      .filter((r) => o.colors[r.name])
                      .map((r) => [r.name, o.colors[r.name]])
                  );
                  set({
                    colors: { ...next, [name]: event.target.value.slice(1) },
                  });
                }}
                type="color"
                value={colors[i]}
              />
              <span className="truncate">{name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={title}>Comparison</legend>
        <div className="flex flex-wrap gap-2">
          {(["date", "launch"] as const).map((align) => (
            <button
              aria-pressed={o.align === align}
              className={button}
              key={align}
              onClick={() => set({ align, zoom: [0, 1000] })}
              type="button"
            >
              {align === "date" ? "Calendar" : "Since launch"}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-xs">
          <label className="flex min-h-8 items-center gap-2">
            <input
              checked={o.scale === "log"}
              onChange={(e) =>
                set({ scale: e.target.checked ? "log" : "linear" })
              }
              type="checkbox"
            />
            Log scale
          </label>
          <label className="flex min-h-8 items-center gap-2">
            <input
              checked={o.grid}
              onChange={() => set({ grid: !o.grid })}
              type="checkbox"
            />
            Grid
          </label>
          <label className="flex min-h-8 items-center gap-2">
            <input
              checked={o.marks}
              onChange={() => set({ marks: !o.marks })}
              type="checkbox"
            />
            Milestones
          </label>
        </div>
      </fieldset>
      <fieldset className="sm:col-span-2">
        <legend className={title}>
          Zoom · drag across the plot or adjust the edges below
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["Start", "End"] as const).map((text, index) => (
            <label className="flex items-center gap-3 text-xs" key={text}>
              {text}
              <input
                aria-valuetext={`${o.zoom[index] / 10}%`}
                className="h-8 min-w-0 flex-1 accent-foreground"
                max={1000}
                min={0}
                onChange={(event) => {
                  const n = Number(event.target.value);
                  const [a, b] = o.zoom;
                  set({
                    zoom: index
                      ? [a, Math.max(a + 1, n)]
                      : [Math.min(n, b - 1), b],
                  });
                }}
                type="range"
                value={o.zoom[index]}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <button
        className={`${button} justify-self-start`}
        onClick={() => set(null)}
        type="button"
      >
        <RotateCcw size={14} />
        Reset studio
      </button>
    </div>
  );
}

function Downloads({ options: o, set, repos, theme }: Props) {
  const [ready, setReady] = useState<File | null>(null);
  const [busy, setBusy] = useState("");
  const [formats, setFormats] = useState<ExportFormat[]>(["png", "svg"]);
  useEffect(() => {
    if (
      !globalThis.MediaRecorder ||
      typeof HTMLCanvasElement.prototype.captureStream !== "function"
    ) {
      return;
    }
    const available = (["mp4", "webm"] as const).filter((format) =>
      recordingType((type) => MediaRecorder.isTypeSupported(type), format)
    );
    setFormats(["png", "svg", ...available]);
  }, []);
  const message = busy
    ? "Preparing artwork…"
    : "Downloads use the selected time range. README embeds use the theme defaults.";
  async function save(format: ExportFormat) {
    setBusy(format);
    setReady(null);
    try {
      const { exportChart } = await import("./download");
      const file = await exportChart(repos, theme, o, format);
      // A long recording can outlive the click that authorized Web Share.
      if (
        navigator.userActivation?.isActive === false &&
        navigator.canShare?.({ files: [file] })
      ) {
        setReady(file);
      } else {
        await saveChartFile(file);
      }
    } catch {
      toast.error("Export failed. Try another format or browser.");
    } finally {
      setBusy("");
    }
  }
  return (
    <fieldset
      className="flex flex-wrap items-end justify-between gap-4"
      disabled={!!busy}
    >
      <div>
        <p className={title}>Canvas · {sizes[o.ratio].join(" × ")}</p>
        <div className="flex gap-1">
          {ratios.map((ratio) => (
            <button
              aria-pressed={o.ratio === ratio}
              className={button}
              key={ratio}
              onClick={() => set({ ratio })}
              type="button"
            >
              {ratio}
            </button>
          ))}
        </div>
      </div>
      <label className="text-xs">
        Playback length
        <select
          className="mt-2 block h-9 rounded-lg border bg-background px-2"
          onChange={(e) =>
            set({ duration: e.target.value as Options["duration"] })
          }
          value={o.duration}
        >
          {["5", "10", "15"].map((s) => (
            <option key={s} value={s}>
              {s} seconds
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-1">
        {formats.map((format) => (
          <button
            className={button}
            key={format}
            onClick={() => save(format)}
            type="button"
          >
            <Download size={14} />
            {format.toUpperCase()}
          </button>
        ))}
      </div>
      {ready && (
        <button
          className={button}
          onClick={async () => {
            if (await saveChartFile(ready)) {
              setReady(null);
            }
          }}
          type="button"
        >
          Share or save {ready.name.split(".").at(-1)?.toUpperCase()}
        </button>
      )}
      {formats.length === 2 && (
        <p className="text-muted-foreground text-xs">
          Video recording needs a compatible browser such as Chrome.
        </p>
      )}
      <p className="w-full text-muted-foreground text-xs" role="status">
        {busy === "webm" || busy === "mp4"
          ? "Recording… Keep this tab visible until the download starts."
          : message}
      </p>
    </fieldset>
  );
}

export function Panel(
  props: Props & {
    playing: boolean;
    toggle: () => void;
    progress: number;
    scrub: (value: number) => void;
    description: string;
  }
) {
  const { options, set, playing, toggle, progress, scrub, description, theme } =
    props;

  const [panel, open] = useState("");
  return (
    <div
      className="border-t bg-background text-foreground"
      data-export-exclude=""
      style={
        {
          "--background": theme.background,
          "--foreground": theme.tooltipText,
          "--ink": theme.tooltipText,
          "--muted": withAlpha(theme.tooltipText, 0.09),
          "--muted-foreground": withAlpha(theme.tooltipText, 0.76),
          "--border": withAlpha(theme.tooltipText, 0.2),
          colorScheme: isLightTheme(theme) ? "light" : "dark",
          accentColor: theme.tooltipText,
        } as CSSProperties
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:px-5">
        <div className="flex grow basis-full items-center gap-2 md:max-w-56 md:basis-auto">
          <button
            aria-label={playing ? "Pause playback" : "Play history"}
            className={button}
            onClick={toggle}
            type="button"
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <input
            aria-label="History position"
            aria-valuetext={description}
            className="h-9 min-w-16 flex-1 accent-foreground"
            max="1000"
            min="0"
            onChange={(e) => scrub(Number(e.target.value) / 1000)}
            type="range"
            value={Math.round(progress * 1000)}
          />
        </div>
        <div className="flex w-full flex-wrap items-center justify-between rounded-lg bg-muted p-0.5 md:w-auto">
          {(options.zoom[0] !== 0 || options.zoom[1] !== 1000) && (
            <button
              className="p-1 text-xs underline"
              onClick={() => set({ zoom: [0, 1000] })}
              type="button"
            >
              Unzoom
            </button>
          )}
          {options.align === "launch" && options.span !== "all" && (
            <span className="px-1 text-xs">First</span>
          )}
          {windows.map((span) => (
            <button
              aria-pressed={options.span === span}
              className="min-h-8 rounded-md px-2.5 font-medium text-muted-foreground text-xs uppercase hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
              key={span}
              onClick={() => set({ span, zoom: [0, 1000] })}
              type="button"
            >
              {span}
            </button>
          ))}
        </div>
        <div className="flex grow justify-end gap-2 md:grow-0">
          <button
            aria-expanded={panel === "customize"}
            className={`${button} grow`}
            onClick={() => open(panel === "customize" ? "" : "customize")}
            type="button"
          >
            <SlidersHorizontal size={15} />
            Customize
          </button>
          <button
            aria-expanded={panel === "export"}
            className={`${button} grow`}
            onClick={() => open(panel === "export" ? "" : "export")}
            type="button"
          >
            <Download size={15} />
            Export
          </button>
        </div>
      </div>
      {panel && (
        <div className="border-t p-4 sm:p-5">
          {panel === "customize" ? (
            <Customize {...props} />
          ) : (
            <Downloads {...props} />
          )}
        </div>
      )}
    </div>
  );
}
