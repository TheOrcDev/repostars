"use client";

import {
  type CSSProperties,
  forwardRef,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Area } from "@/components/charts/area";
import { AreaChart } from "@/components/charts/area-chart";
import {
  useChartHover,
  useChartStable,
} from "@/components/charts/chart-context";
import { Grid } from "@/components/charts/grid";
import { StarChartEffect } from "@/components/charts/star-chart-effect";
import {
  formatFullDate,
  formatStars,
  getChartThemeVars,
  getRangeStats,
  getRepoLegendItems,
  getRepoSeriesKeys,
  mergeStarHistories,
  type RangeStats,
  type RepoChartData,
} from "@/components/charts/star-history-data";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import {
  TooltipContent,
  type TooltipRow,
} from "@/components/charts/tooltip/tooltip-content";
import { XAxis } from "@/components/charts/x-axis";
import { StarCompanionCharts } from "@/components/star-companion-charts";
import type { ChartTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";

interface StarChartProps {
  preview?: boolean;
  repos: RepoChartData[];
  theme: ChartTheme;
}

type ChartStyle = CSSProperties & Record<`--${string}`, string>;

function YAxis({ fontSize = 12 }: { fontSize?: number }) {
  const { yScale, innerHeight } = useChartStable();
  const ticks = yScale.ticks?.(5) ?? [0];

  return (
    <g>
      {ticks.map((tick) => (
        <text
          dominantBaseline="middle"
          fill="var(--chart-foreground)"
          fontSize={fontSize}
          key={tick}
          opacity={0.82}
          textAnchor="end"
          x={-12}
          y={Math.max(0, Math.min(innerHeight, yScale(tick) ?? 0))}
        >
          {formatStars(tick)}
        </text>
      ))}
    </g>
  );
}

YAxis.displayName = "YAxis";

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
  stats,
  theme,
}: {
  stats: RangeStats | null;
  theme: ChartTheme;
}) {
  if (!stats) {
    return null;
  }

  return (
    <div
      className="mt-3 grid gap-3 border-t pt-3 text-xs sm:grid-cols-[1fr_auto]"
      style={{ borderColor: theme.gridColor, color: theme.textColor }}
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

// Include years on the landing comparison, which spans multiple years.
function PreviewAxis() {
  const { xScale, innerWidth, innerHeight } = useChartStable();
  const [start, end] = xScale.domain();
  if (!(start && end)) {
    return null;
  }
  const count = innerWidth < 460 ? 3 : 6;
  return (
    <g>
      {Array.from({ length: count }, (_, index) => {
        const fraction = index / (count - 1);
        const date = new Date(
          start.getTime() + fraction * (end.getTime() - start.getTime())
        );
        return (
          <text
            fill="var(--chart-label)"
            fontSize={12}
            key={date.getTime()}
            textAnchor="middle"
            x={xScale(date)}
            y={innerHeight + 25}
          >
            {date.toLocaleDateString("en-US", {
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </text>
        );
      })}
    </g>
  );
}
PreviewAxis.displayName = "XAxis";

function PreviewEndpoints({ repos, theme }: StarChartProps) {
  const { xScale, yScale, data, xAccessor, chartPhase } = useChartStable();
  const latest = data.at(-1);
  if (!latest || chartPhase !== "ready") {
    return null;
  }
  return (
    <g>
      {repos.map(({ name }, i) => (
        <circle
          cx={xScale(xAccessor(latest))}
          cy={yScale(Number(latest[name]))}
          fill={theme.lineColors[i]}
          key={name}
          r={4.5}
          stroke={theme.background}
          strokeWidth={2}
        />
      ))}
    </g>
  );
}

// Markers render outside the reveal mask so the last point stays circular.
PreviewEndpoints.displayName = "SeriesMarkers";

function getChartStyle(theme: ChartTheme, preview: boolean): ChartStyle {
  return {
    ...getChartThemeVars(theme),
    ...(preview && {
      "--chart-foreground": theme.tooltipText,
      "--chart-tooltip-muted": theme.tooltipText,
      "--chart-label":
        "color-mix(in srgb,var(--chart-tooltip-foreground) 80%,transparent)",
      "--preview-grid":
        "color-mix(in srgb,var(--chart-tooltip-foreground) 17%,transparent)",
    }),
    background: preview ? "transparent" : theme.background,
    color: theme.textColor,
    fontFamily: preview
      ? "var(--font-sans), sans-serif"
      : (theme.fontFamily ?? "var(--font-chart), sans-serif"),
  };
}

const previewStyle = {
  lineStyle: { fadeEdges: false, strokeWidth: 2.9 },
  fillScale: 3,
  layout: {
    aspectRatio: "auto",
    margin: { top: 24, right: 33, bottom: 36, left: 58 },
    style: { height: "var(--plot-height)", touchAction: "pan-y" },
  },
} as const;
const workspaceStyle = {
  lineStyle: { fadeEdges: true, strokeWidth: 2.4 },
  fillScale: 1.8,
  layout: {
    aspectRatio: "2 / 1",
    margin: { top: 24, right: 24, bottom: 36, left: 58 },
    style: { minHeight: 360 },
  },
} as const;

function ChartLegend({
  legendItems,
}: {
  legendItems: ReturnType<typeof getRepoLegendItems>;
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-4 text-[13px]">
      {legendItems.map((item) => (
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5",
            // A single repo gets the full row; capping widths only keeps
            // side-by-side legends from crowding each other out.
            legendItems.length > 1 && "max-w-[260px]"
          )}
          key={item.name}
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: item.color }}
          />
          <span className="truncate" data-legend-label title={item.name}>
            {item.name}
          </span>
          <span className="shrink-0 whitespace-nowrap tabular-nums opacity-75">
            ★ {formatStars(item.stars)}
          </span>
        </div>
      ))}
    </div>
  );
}

function StarTooltip({
  repoNames,
  theme,
  preview,
}: {
  repoNames: string[];
  theme: ChartTheme;
  preview: boolean;
}) {
  const tooltipRows = (point: Record<string, unknown>): TooltipRow[] =>
    repoNames.map((name, index) => ({
      color: theme.lineColors[index % theme.lineColors.length],
      label: name,
      value: formatStars(Number(point[name] ?? 0)),
    }));

  function previewTooltip({ point }: { point: Record<string, unknown> }) {
    return (
      <TooltipContent
        rows={tooltipRows(point)}
        title={(point.date as Date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        })}
      />
    );
  }

  return (
    <ChartTooltip
      className={preview ? "preview-tooltip" : undefined}
      content={preview ? previewTooltip : undefined}
      panelStyle={{
        minWidth: preview ? 0 : undefined,
        background: theme.tooltipBg,
        border: `1px solid ${theme.tooltipBorder}`,
      }}
      rows={tooltipRows}
      showDatePill={!preview}
    />
  );
}
StarTooltip.displayName = "ChartTooltip";

export const StarChart = forwardRef<HTMLDivElement, StarChartProps>(
  function StarChart({ repos, theme, preview = false }, ref) {
    const { layout, lineStyle, fillScale } = preview
      ? previewStyle
      : workspaceStyle;
    const rows = useMemo(() => mergeStarHistories(repos), [repos]);
    const repoNames = useMemo(() => getRepoSeriesKeys(repos), [repos]);
    const legendItems = useMemo(
      () => getRepoLegendItems(repos, theme),
      [repos, theme]
    );
    const [rangeStats, setRangeStats] = useState<RangeStats | null>(null);
    const [showInsights, setShowInsights] = useState(false);
    const chartStyle = useMemo(
      () => getChartStyle(theme, preview),
      [theme, preview]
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

    return (
      <div
        className={preview ? "preview-chart" : "rounded-lg p-4"}
        ref={ref}
        style={chartStyle}
      >
        {!preview && legendItems.length > 0 ? (
          <ChartLegend legendItems={legendItems} />
        ) : null}

        <AreaChart data={rows} {...layout}>
          <Grid
            horizontal
            stroke={preview ? "var(--preview-grid)" : theme.gridColor}
            vertical={!preview && repoNames.length <= 2}
          />
          <YAxis />
          {repoNames.map((name, index) => (
            <Area
              dataKey={name}
              {...lineStyle}
              fill={theme.lineColors[index % theme.lineColors.length]}
              fillOpacity={theme.areaOpacity * fillScale}
              gradientToOpacity={0}
              key={name}
              markers={{
                radius: 3,
                strokeWidth: 2,
              }}
              showMarkers={repoNames.length === 2 && rows.length <= 80}
              stroke={theme.lineColors[index % theme.lineColors.length]}
            />
          ))}
          {preview && <PreviewEndpoints repos={repos} theme={theme} />}
          <SelectionStatsBridge
            onChange={setRangeStats}
            repoNames={repoNames}
            rows={rows}
            theme={theme}
          />
          {preview ? <PreviewAxis /> : <XAxis numTicks={5} />}
          <StarChartEffect themeId={theme.id} />
          <StarTooltip preview={preview} repoNames={repoNames} theme={theme} />
        </AreaChart>

        <RangeStatsPanel stats={rangeStats} theme={theme} />
        {!preview && repos.length > 1 ? (
          <>
            {/* Optional insights are left out of PNG exports (see export-bar). */}
            <div className="mt-3 flex justify-end" data-export-exclude>
              <button
                aria-expanded={showInsights}
                className="rounded-md border px-2.5 py-1 text-xs transition-colors hover:opacity-100"
                onClick={() => setShowInsights((open) => !open)}
                style={{
                  borderColor: theme.gridColor,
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
