"use client";

import {
  type CSSProperties,
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Area } from "@/components/charts/area";
import { AreaChart } from "@/components/charts/area-chart";
import { useChartHover } from "@/components/charts/chart-context";
import type { ChartPhase } from "@/components/charts/chart-phase";
import { StarChartEffect } from "@/components/charts/star-chart-effect";
import {
  StarEndpoints,
  StarGlow,
  StarGrid,
  type StarSeries,
  StarXAxis,
  StarYAxis,
} from "@/components/charts/star-chart-layers";
import {
  formatCompactStars,
  formatTooltipDate,
  getStarChartLook,
  PREVIEW_MARGIN,
  type StarChartLook,
  seriesFillOpacity,
  starStrokeWidth,
  withAlpha,
} from "@/components/charts/star-chart-look";
import {
  formatFullDate,
  formatStars,
  getChartThemeVars,
  getGrowthStats,
  getRangeStats,
  getRepoSeriesKeys,
  mergeStarHistories,
  type RangeStats,
  type RepoChartData,
  type RepoGain,
} from "@/components/charts/star-history-data";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { StarCompanionCharts } from "@/components/star-companion-charts";
import type { ChartTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";

interface StarChartProps {
  /** Fires once the chart is drawn and at rest (after any reveal). */
  onReady?: () => void;
  preview?: boolean;
  repos: RepoChartData[];
  /** Draw at rest, without the enter reveal (it already played). */
  skipReveal?: boolean;
  theme: ChartTheme;
}

type ChartStyle = CSSProperties & Record<`--${string}`, string>;

const GROWTH_WINDOW_DAYS = 30;
const REVEAL_MS = 1300;
const DAY_MS = 24 * 60 * 60 * 1000;

function SelectionStatsBridge({
  onChange,
  repoNames,
  rows,
  theme,
}: {
  onChange: (stats: RangeStats | null) => void;
  repoNames: string[];
  rows: ReturnType<typeof mergeStarHistories>;
  theme: ChartTheme;
}) {
  const { selection } = useChartHover();

  useEffect(() => {
    if (!selection?.active) {
      onChange(null);
      return;
    }
    onChange(
      getRangeStats(
        rows,
        repoNames,
        theme,
        selection.startIndex,
        selection.endIndex
      )
    );
  }, [onChange, repoNames, rows, selection, theme]);

  return null;
}

function RangeStatsPanel({
  look,
  stats,
  theme,
}: {
  look: StarChartLook;
  stats: RangeStats | null;
  theme: ChartTheme;
}) {
  if (!stats) {
    return null;
  }

  return (
    <div
      className="mt-3 grid gap-3 border-t pt-3 text-xs sm:grid-cols-[1fr_auto]"
      style={{ borderColor: look.gridColor, color: theme.textColor }}
    >
      <div className="min-w-0">
        <div className="font-medium" style={{ color: theme.tooltipText }}>
          {formatFullDate(stats.startDate)} to {formatFullDate(stats.endDate)}
        </div>
        {stats.fastest ? (
          <div className="mt-1 truncate">
            Fastest:{" "}
            <span style={{ color: stats.fastest.color }}>
              {stats.fastest.name}
            </span>{" "}
            +{formatStars(stats.fastest.gain)}
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2 font-semibold tabular-nums sm:justify-end">
        <span style={{ color: theme.tooltipText }}>
          +{formatStars(stats.totalGain)}
        </span>
        <span className="font-normal opacity-75">stars</span>
      </div>
    </div>
  );
}

function getChartStyle(
  theme: ChartTheme,
  look: StarChartLook,
  preview: boolean
): ChartStyle {
  const lead = theme.lineColors[0] ?? theme.textColor;
  const layers: string[] = [];
  if (!preview && look.surfaceGlow > 0) {
    layers.push(
      `radial-gradient(110% 70% at 88% -10%, ${withAlpha(lead, look.surfaceGlow)}, transparent 65%)`
    );
  }
  if (theme.id === "terminal" && !preview) {
    // CRT scanlines: Terminal keeps its phosphor character.
    layers.push(
      "repeating-linear-gradient(0deg, #33ff3308 0 1px, transparent 1px 3px)"
    );
  }
  return {
    ...getChartThemeVars(theme),
    "--chart-crosshair": withAlpha(theme.tooltipText, look.isLight ? 0.4 : 0.5),
    ...(preview && {
      "--chart-foreground": theme.tooltipText,
      "--chart-tooltip-muted": theme.tooltipText,
    }),
    backgroundColor: preview ? "transparent" : theme.background,
    backgroundImage: layers.length > 0 ? layers.join(", ") : undefined,
    color: theme.textColor,
    fontFamily: preview
      ? "var(--font-sans), sans-serif"
      : (theme.fontFamily ?? "var(--font-chart), sans-serif"),
  };
}

const previewLayout = {
  aspectRatio: "auto",
  margin: PREVIEW_MARGIN,
  style: { height: "var(--plot-height)", touchAction: "pan-y" },
} as const;
const workspaceLayout = {
  aspectRatio: "2.15 / 1",
  margin: { top: 18, right: 64, bottom: 34, left: 44 },
  style: { minHeight: 300 },
} as const;

function splitRepoName(name: string) {
  const slash = name.indexOf("/");
  return slash === -1
    ? { owner: "", repo: name }
    : { owner: name.slice(0, slash + 1), repo: name.slice(slash + 1) };
}

/**
 * Header for the workspace chart: each repo's exact total, big, with its
 * gain over the last 30 days. Doubles as the legend.
 */
function ChartLegend({
  gains,
  look,
  theme,
  windowDays,
}: {
  gains: RepoGain[];
  look: StarChartLook;
  theme: ChartTheme;
  windowDays: number[];
}) {
  const single = gains.length === 1;
  return (
    <div
      className={cn(
        "mb-4 grid gap-x-6 gap-y-4",
        // Equal cells keep totals aligned however long the repo names are.
        single
          ? "grid-cols-1"
          : "grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]"
      )}
    >
      {gains.map((item, index) => {
        const { owner, repo } = splitRepoName(item.name);
        const days = windowDays[index] ?? GROWTH_WINDOW_DAYS;
        return (
          <div className="min-w-0" key={item.name}>
            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  background: item.color,
                  boxShadow: look.isLight
                    ? undefined
                    : `0 0 10px ${withAlpha(item.color, 0.8)}`,
                }}
              />
              <span className="truncate" data-legend-label title={item.name}>
                <span style={{ color: look.labelColor }}>{owner}</span>
                <span
                  className="font-medium"
                  style={{ color: theme.tooltipText }}
                >
                  {repo}
                </span>
              </span>
            </div>
            <div
              className={cn(
                "mt-1.5 flex items-baseline gap-x-2.5 gap-y-1.5",
                single ? "flex-wrap" : "flex-col items-start"
              )}
            >
              <span
                className={cn(
                  "font-semibold tabular-nums leading-none tracking-tight",
                  single ? "text-[30px]" : "text-[22px]"
                )}
                style={{ color: theme.tooltipText }}
              >
                {item.current.toLocaleString("en-US")}
              </span>
              <span
                className="whitespace-nowrap text-xs tabular-nums"
                style={{ color: look.labelColor }}
              >
                <span className="font-medium" style={{ color: item.color }}>
                  +{formatCompactStars(item.gain)}
                </span>{" "}
                in {days}d
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function StarTooltip({
  look,
  series,
  spanMs,
  theme,
}: {
  look: StarChartLook;
  series: StarSeries[];
  spanMs: number;
  theme: ChartTheme;
}) {
  function content({ point }: { point: Record<string, unknown> }) {
    const rows = series
      .map(({ color, key }) => ({
        color,
        key,
        value: Number(point[key] ?? 0),
      }))
      .sort((a, b) => b.value - a.value);
    return (
      <div className="px-3 py-2.5">
        <div
          className="mb-2 text-[11px] uppercase tracking-wider"
          style={{ color: look.labelColor }}
        >
          {formatTooltipDate(point.date as Date, spanMs)}
        </div>
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div
              className="flex items-center justify-between gap-5 text-[13px]"
              key={row.key}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-3 w-[3px] shrink-0 rounded-full"
                  style={{ background: row.color }}
                />
                <span
                  className="max-w-[180px] truncate"
                  style={{ color: withAlpha(theme.tooltipText, 0.75) }}
                >
                  {row.key}
                </span>
              </span>
              <span
                className="font-semibold tabular-nums"
                style={{ color: theme.tooltipText }}
              >
                {row.value.toLocaleString("en-US")}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <ChartTooltip
      content={content}
      panelStyle={{
        minWidth: 0,
        background: withAlpha(theme.tooltipBg, 0.88),
        border: `1px solid ${withAlpha(theme.tooltipBorder, 0.7)}`,
        boxShadow: look.isLight
          ? "0 12px 32px -12px #0f172a40"
          : "0 16px 40px -12px #000c",
      }}
      showDatePill={false}
    />
  );
}
StarTooltip.displayName = "ChartTooltip";

export const StarChart = forwardRef<HTMLDivElement, StarChartProps>(
  function StarChart(
    { onReady, repos, theme, preview = false, skipReveal = false },
    ref
  ) {
    const layout = preview ? previewLayout : workspaceLayout;
    const look = useMemo(() => getStarChartLook(theme), [theme]);
    const rows = useMemo(() => mergeStarHistories(repos), [repos]);
    const repoNames = useMemo(() => getRepoSeriesKeys(repos), [repos]);
    const series = useMemo<StarSeries[]>(
      () =>
        repoNames.map((key, index) => ({
          color: theme.lineColors[index % theme.lineColors.length],
          key,
        })),
      [repoNames, theme]
    );
    const gains = useMemo(
      () => getGrowthStats(repos, theme, GROWTH_WINDOW_DAYS),
      [repos, theme]
    );
    // A repo younger than the growth window gained everything since launch:
    // say "in 5d", not "in 30d".
    const windowDays = useMemo(
      () =>
        repos.map((repo) => {
          const first = repo.data[0];
          const last = repo.data.at(-1);
          if (!(first && last)) {
            return GROWTH_WINDOW_DAYS;
          }
          const ageDays =
            (new Date(last.date).getTime() - new Date(first.date).getTime()) /
            DAY_MS;
          return Math.max(1, Math.min(GROWTH_WINDOW_DAYS, Math.ceil(ageDays)));
        }),
      [repos]
    );
    const spanMs = useMemo(() => {
      const first = rows[0]?.date.getTime() ?? 0;
      const last = rows.at(-1)?.date.getTime() ?? first;
      return last - first;
    }, [rows]);
    const [rangeStats, setRangeStats] = useState<RangeStats | null>(null);
    const [showInsights, setShowInsights] = useState(false);
    const chartStyle = useMemo(
      () => getChartStyle(theme, look, preview),
      [theme, look, preview]
    );
    const handlePhaseChange = useCallback(
      (phase: ChartPhase) => {
        if (phase === "ready") {
          onReady?.();
        }
      },
      [onReady]
    );

    if (repos.length === 0 || rows.length === 0) {
      return (
        <div
          className="flex h-[400px] items-center justify-center rounded-lg"
          ref={ref}
          style={chartStyle}
        >
          No star data available
        </div>
      );
    }

    const strokeWidth = starStrokeWidth(series.length);
    const fillOpacity = seriesFillOpacity(look, series.length);
    const labelColor = preview
      ? withAlpha(theme.tooltipText, 0.62)
      : look.labelColor;
    const terminal = theme.id === "terminal";

    return (
      <div
        className={preview ? "preview-chart" : "p-4 sm:p-6"}
        ref={ref}
        style={chartStyle}
      >
        {preview ? null : (
          <ChartLegend
            gains={gains}
            look={look}
            theme={theme}
            windowDays={windowDays}
          />
        )}

        <AreaChart
          animationDuration={REVEAL_MS}
          data={rows}
          onPhaseChange={handlePhaseChange}
          skipEnterReveal={skipReveal}
          {...layout}
        >
          <StarGrid
            baselineColor={
              preview ? withAlpha(theme.tooltipText, 0.22) : look.baselineColor
            }
            color={
              preview ? withAlpha(theme.tooltipText, 0.09) : look.gridColor
            }
            dash={terminal ? "2 4" : undefined}
          />
          <StarYAxis color={labelColor} />
          <StarGlow
            blur={look.glowBlur}
            opacity={look.glowOpacity}
            series={series}
            strokeWidth={strokeWidth}
          />
          {series.map(({ color, key }) => (
            <Area
              dataKey={key}
              fadeEdges={false}
              fill={color}
              fillOpacity={fillOpacity}
              gradientToOpacity={0}
              key={key}
              stroke={color}
              strokeWidth={strokeWidth}
            />
          ))}
          <StarEndpoints
            background={theme.background}
            outline={look.outlineTags}
            series={series}
            tagText={look.tagText}
          />
          <SelectionStatsBridge
            onChange={setRangeStats}
            repoNames={repoNames}
            rows={rows}
            theme={theme}
          />
          <StarXAxis color={labelColor} />
          <StarChartEffect themeId={theme.id} />
          <StarTooltip
            look={look}
            series={series}
            spanMs={spanMs}
            theme={theme}
          />
        </AreaChart>

        <RangeStatsPanel look={look} stats={rangeStats} theme={theme} />
        {!preview && repos.length > 1 ? (
          <>
            {/* Optional insights are left out of PNG exports (see export-bar). */}
            <div className="mt-3 flex justify-end" data-export-exclude>
              <button
                aria-expanded={showInsights}
                className="rounded-md border px-2.5 py-1 text-xs transition-colors hover:opacity-100"
                onClick={() => setShowInsights((open) => !open)}
                style={{
                  borderColor: look.gridColor,
                  color: theme.textColor,
                  opacity: showInsights ? 1 : 0.8,
                }}
                type="button"
              >
                {showInsights ? "Hide insights" : "Show insights"}
              </button>
            </div>
            {showInsights ? (
              <div data-export-exclude>
                <StarCompanionCharts repos={repos} theme={theme} />
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }
);
