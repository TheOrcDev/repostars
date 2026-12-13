"use client";
import {
  ArrowUpRight,
  ChevronDown,
  CodeXml,
  Palette,
  RotateCcw,
  Star,
} from "lucide-react";
import dynamic from "next/dynamic";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  buildPosterGeometry,
  type PosterGeometry,
} from "@/components/charts/example-poster-geometry";
import { preloadChartEffects } from "@/components/charts/star-chart-effect";
import type { RepoChartData } from "@/components/charts/star-history-data";
import { type ExampleData, formatAsOf } from "@/lib/example-series";
import { readmeEmbedCode } from "@/lib/readme-embed";
import { type ChartTheme, themes } from "@/lib/themes";
import { cn } from "@/lib/utils";
import { ExamplePoster, ExamplePosterPaths } from "./example-poster";

const loadStarChart = () => import("./star-chart");
const StarChart = dynamic(() => loadStarChart().then((m) => m.StarChart));

/** Light and dark posters when the server can't know the visitor's mode. */
const AUTO_POSTERS = [
  { mode: "dark", theme: themes.dark },
  { mode: "light", theme: themes.light },
] as const;
const AUTO_COLOR_COUNT = 5;

type AutoStyle = Record<`--${string}`, string>;

/** Mode-picked colours for the frame before the theme is known. */
function autoFrameStyle(): AutoStyle {
  const style: AutoStyle = {
    "--auto-bg-dark": themes.dark.background,
    "--auto-bg-light": themes.light.background,
    "--auto-text-dark": themes.dark.tooltipText,
    "--auto-text-light": themes.light.tooltipText,
  };
  for (let i = 0; i < AUTO_COLOR_COUNT; i++) {
    style[`--auto-c${i}-dark`] = themes.dark.lineColors[i];
    style[`--auto-c${i}-light`] = themes.light.lineColors[i];
  }
  return style;
}

/** Every poster CSS animation that ends (not the endless end-dot pulse). */
function finiteAnimations(node: HTMLElement) {
  if (typeof node.getAnimations !== "function") {
    return [];
  }
  return node
    .getAnimations({ subtree: true })
    .filter(
      (a) =>
        a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY
    );
}

/**
 * The example chart. On first load it shows the server-drawn poster (no
 * JavaScript, no fetch, short CSS reveal); once that settles and the page
 * has hydrated, the interactive chart takes over at rest, pixel for pixel.
 * Replays and theme changes use the live chart's own reveal.
 */
function LivePlot({
  geometry,
  intro,
  series,
  theme,
  themeKnown,
}: {
  geometry: PosterGeometry | null;
  intro: boolean;
  series: RepoChartData[];
  theme: ChartTheme;
  themeKnown: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const showPoster = intro && geometry !== null;
  const [visible, setVisible] = useState(false);
  const [posterSettled, setPosterSettled] = useState(!showPoster);
  const [liveReady, setLiveReady] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Fetch the live chart while the poster reveals, so the hand-over
          // follows right after it.
          loadStarChart().catch(() => undefined);
          preloadChartEffects();
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "80px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Hand over only after the poster's reveal and tag entrance have ended.
  useEffect(() => {
    const node = posterRef.current;
    if (!node || posterSettled) {
      return;
    }
    let cancelled = false;
    Promise.all(finiteAnimations(node).map((a) => a.finished))
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) {
          setPosterSettled(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [posterSettled]);

  const markLiveReady = useCallback(() => setLiveReady(true), []);
  // The live chart mounts hidden as soon as it can and replaces the poster
  // once both are at rest.
  const handOver = showPoster && !(liveReady && posterSettled);
  const mountLive = visible && themeKnown;

  return (
    <div className="plot" ref={ref}>
      {handOver && geometry ? (
        <div ref={posterRef}>
          <style>{geometry.css}</style>
          <ExamplePosterPaths geometry={geometry} />
          {/* One list in both states, keyed by theme, so the poster that
              matches the resolved mode stays mounted mid-reveal. */}
          {(themeKnown ? [{ mode: undefined, theme }] : AUTO_POSTERS).map(
            (poster) => (
              <ExamplePoster
                geometry={geometry}
                key={poster.theme.id}
                mode={poster.mode}
                theme={poster.theme}
              />
            )
          )}
        </div>
      ) : null}
      {mountLive ? (
        // The chunk may still be loading: suspend here, never above the
        // poster (hiding it would restart its reveal).
        <Suspense fallback={null}>
          <div
            className={cn(
              showPoster && "plot-live-quiet",
              handOver && "plot-live-pending"
            )}
          >
            <StarChart
              onReady={showPoster ? markLiveReady : undefined}
              preview
              repos={series}
              skipReveal={showPoster}
              theme={theme}
            />
          </div>
        </Suspense>
      ) : null}
    </div>
  );
}

export function Comparison({
  example,
  theme,
  themeKnown,
  onThemeChange,
}: {
  example: ExampleData;
  theme: ChartTheme;
  /** False until the browser has told us light or dark. */
  themeKnown: boolean;
  onThemeChange: (id: string) => void;
}) {
  const { asOf, names: repos, series } = example;
  const [replay, setReplay] = useState(0);
  const [touched, setTouched] = useState(false);
  const geometry = useMemo(() => buildPosterGeometry(series), [series]);
  const asOfLabel = formatAsOf(asOf);
  const background = themeKnown ? theme.background : "var(--auto-bg)";
  const text = themeKnown ? theme.tooltipText : "var(--auto-text)";
  const colorAt = (i: number) =>
    themeKnown ? theme.lineColors[i] : `var(--auto-c${i % AUTO_COLOR_COUNT})`;
  const openHref = `/?repos=${repos.join(",")}${themeKnown ? `&theme=${theme.id}` : ""}`;

  async function copyEmbed() {
    try {
      await navigator.clipboard.writeText(readmeEmbedCode(repos, theme.id));
      toast.success("Ollama README embed copied");
    } catch {
      toast.error("Couldn’t copy the embed");
    }
  }
  return (
    <section aria-label="Example comparison" className="preview">
      <div
        className="showcase"
        data-auto-theme={themeKnown ? undefined : ""}
        style={{
          ...(themeKnown ? null : autoFrameStyle()),
          backgroundColor: background,
          color: text,
        }}
      >
        <div className="preview-head">
          <div className="legend">
            {series.map(({ name, data }, i) => (
              <div key={name}>
                <div className="series-name">
                  <span style={{ background: colorAt(i), color: colorAt(i) }} />
                  {name}
                </div>
                <div className="total">
                  <Star
                    fill="currentColor"
                    size={17}
                    style={{ color: colorAt(i) }}
                  />
                  {data.at(-1)?.stars.toLocaleString("en-US")}
                </div>
              </div>
            ))}
          </div>
          <div className="controls">
            <button
              aria-label="Replay chart reveal"
              className="motion-reduce:hidden"
              onClick={() => {
                setTouched(true);
                setReplay((n) => n + 1);
              }}
              title="Replay chart reveal"
              type="button"
            >
              <RotateCcw size={16} />
            </button>
            <label>
              <Palette size={16} />
              {themeKnown ? (
                theme.name
              ) : (
                <>
                  <span data-auto-mode="dark">{themes.dark.name}</span>
                  <span data-auto-mode="light">{themes.light.name}</span>
                </>
              )}
              <ChevronDown size={14} />
              <select
                aria-label="Preview chart theme"
                onChange={(event) => {
                  setTouched(true);
                  onThemeChange(event.target.value);
                }}
                value={theme.id}
              >
                {Object.values(themes).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <a href={openHref}>
              Open chart <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <LivePlot
          geometry={geometry}
          intro={!touched}
          // The first draw keeps one key across the theme resolving, so the
          // poster's reveal is never restarted; later changes replay.
          key={touched ? `${theme.id}-${replay}` : "intro"}
          series={series}
          theme={theme}
          themeKnown={themeKnown}
        />
      </div>
      <div className="preview-foot">
        <p>
          Explore {Object.keys(themes).length} themes, export a PNG or share a
          link.
          {asOfLabel ? (
            <>
              {" "}
              <span className="as-of">Stars as of {asOfLabel}.</span>
            </>
          ) : null}
        </p>
        <button onClick={copyEmbed} type="button">
          <CodeXml size={17} />
          Copy Ollama README embed
        </button>
      </div>
    </section>
  );
}
