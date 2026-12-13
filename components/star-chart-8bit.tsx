"use client";

import { curveStepAfter } from "@visx/curve";
import { type CSSProperties, forwardRef, useMemo } from "react";
import { Area } from "@/components/charts/area";
import { AreaChart } from "@/components/charts/area-chart";
import { useChartStable } from "@/components/charts/chart-context";
import { Grid } from "@/components/charts/grid";
import { StarChartEffect } from "@/components/charts/star-chart-effect";
import {
  formatCompactStars,
  spreadLabels,
} from "@/components/charts/star-chart-look";
import {
  formatChartDate,
  formatFullDate,
  formatStars,
  getChartThemeVars,
  getRepoLegendItems,
  getRepoSeriesKeys,
  mergeStarHistories,
  type RepoChartData,
} from "@/components/charts/star-history-data";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import type { TooltipRow } from "@/components/charts/tooltip/tooltip-content";
import { BitCard } from "@/components/ui/bit-card";
import type { ChartTheme } from "@/lib/themes";
import { cn } from "@/lib/utils";

interface StarChart8BitProps {
  repos: RepoChartData[];
  theme: ChartTheme;
}

type ChartStyle = CSSProperties & Record<`--${string}`, string>;

const BIT_TIMELINE_POINT_COUNT = 72;
const BIT_AXIS_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
});

function formatBitAxisDate(date: Date) {
  return BIT_AXIS_DATE_FORMATTER.format(date).replace(" ", " '");
}

function YAxis() {
  const { yScale, innerHeight } = useChartStable();
  const ticks = yScale.ticks?.(3) ?? [0];

  return (
    <g>
      {ticks.map((tick) => (
        <text
          dominantBaseline="middle"
          fill="var(--chart-foreground)"
          fontFamily="'Press Start 2P', monospace"
          fontSize={7}
          key={tick}
          opacity={0.78}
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

function PixelXAxis({ numTicks = 4 }: { numTicks?: number }) {
  const { xScale, innerHeight } = useChartStable();
  const [startDate, endDate] = xScale.domain();

  if (!(startDate && endDate)) {
    return null;
  }

  const startMs = startDate.getTime();
  const spanMs = endDate.getTime() - startMs;
  const tickCount = Math.max(2, numTicks);
  const ticks = Array.from({ length: tickCount }, (_, index) => {
    const progress = index / (tickCount - 1);
    const date = new Date(startMs + spanMs * progress);
    return {
      date,
      x: xScale(date) ?? 0,
    };
  });

  return (
    <g>
      {ticks.map(({ date, x }, index) => (
        <g key={date.getTime()} transform={`translate(${x},${innerHeight})`}>
          <line
            stroke="var(--chart-foreground)"
            strokeWidth={2}
            x1={0}
            x2={0}
            y1={0}
            y2={6}
          />
          <text
            dominantBaseline="hanging"
            fill="var(--chart-foreground)"
            fontFamily="'Press Start 2P', monospace"
            fontSize={8}
            opacity={0.9}
            textAnchor={tickAnchor(index, tickCount)}
            y={12}
          >
            {formatBitAxisDate(date)}
          </text>
        </g>
      ))}
    </g>
  );
}

PixelXAxis.displayName = "XAxis";

// Edge labels hang inward so "Dec '26" never runs past the plot.
function tickAnchor(index: number, count: number) {
  if (index === 0) {
    return "start";
  }
  return index === count - 1 ? "end" : "middle";
}

const PIXEL_TAG_HEIGHT = 16;
const PIXEL_TAG_GAP = 19;
const PIXEL_TAG_CHAR = 7;

/** Square end markers plus blocky value tags at each line's latest point. */
function PixelEndMarkers({
  repoNames,
  theme,
}: {
  repoNames: string[];
  theme: ChartTheme;
}) {
  const { data, xAccessor, xScale, yScale, chartPhase, innerHeight } =
    useChartStable();
  const latest = data.at(-1);
  if (!latest || chartPhase !== "ready") {
    return null;
  }
  const x = xScale(xAccessor(latest)) ?? 0;
  const ys = repoNames.map((name) => yScale(Number(latest[name] ?? 0)) ?? 0);
  const tagYs = spreadLabels(ys, PIXEL_TAG_GAP, 8, innerHeight - 8);
  return (
    <g
      data-shader-reveal-anchor=""
      pointerEvents="none"
      shapeRendering="crispEdges"
    >
      {repoNames.map((name, index) => {
        const color = theme.lineColors[index % theme.lineColors.length];
        const y = ys[index] ?? 0;
        const tagY = Math.round(tagYs[index] ?? y);
        const label = formatCompactStars(Number(latest[name] ?? 0));
        const width = label.length * PIXEL_TAG_CHAR + 10;
        return (
          <g className="star-endpoint-tag" key={name}>
            <rect
              fill={color}
              height={10}
              stroke={theme.background}
              strokeWidth={2}
              width={10}
              x={x - 5}
              y={y - 5}
            />
            <rect
              fill={color}
              height={PIXEL_TAG_HEIGHT}
              width={width}
              x={x + 10}
              y={tagY - PIXEL_TAG_HEIGHT / 2}
            />
            <text
              dominantBaseline="central"
              fill={theme.background}
              fontFamily="'Press Start 2P', monospace"
              fontSize={7}
              x={x + 15}
              y={tagY + 1}
            >
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

PixelEndMarkers.displayName = "SeriesMarkers";

function PixelStartMarkers({
  repoNames,
  theme,
}: {
  repoNames: string[];
  theme: ChartTheme;
}) {
  const { data, xAccessor, xScale, yScale } = useChartStable();

  return (
    <g shapeRendering="crispEdges">
      {repoNames.map((name, index) => {
        const color = theme.lineColors[index % theme.lineColors.length];
        const points = data.flatMap((point) => {
          const value = point[name];
          if (typeof value !== "number") {
            return [];
          }
          const x = xScale(xAccessor(point)) ?? 0;
          const y = yScale(value) ?? 0;
          return [{ x, y }];
        });
        const first = points[0];

        return (
          <g key={name}>
            {first ? (
              <rect
                fill={theme.background}
                height={8}
                stroke={color}
                strokeWidth={2}
                width={8}
                x={first.x - 4}
                y={first.y - 4}
              />
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

PixelStartMarkers.displayName = "SeriesMarkers";

export const StarChart8Bit = forwardRef<HTMLDivElement, StarChart8BitProps>(
  function StarChart8Bit({ repos, theme }, ref) {
    const rows = useMemo(
      () =>
        mergeStarHistories(repos, {
          pointCount: BIT_TIMELINE_POINT_COUNT,
          step: true,
        }),
      [repos]
    );
    const repoNames = useMemo(() => getRepoSeriesKeys(repos), [repos]);
    const legendItems = useMemo(
      () => getRepoLegendItems(repos, theme),
      [repos, theme]
    );
    const chartStyle = useMemo<ChartStyle>(
      () => ({
        ...getChartThemeVars(theme),
        background: theme.background,
        color: theme.textColor,
        fontFamily: "'Press Start 2P', monospace",
        imageRendering: "pixelated",
        shapeRendering: "crispEdges",
        "--bit-border": theme.lineColors[0],
      }),
      [theme]
    );

    if (repos.length === 0 || rows.length === 0) {
      return (
        <div ref={ref} style={chartStyle}>
          <BitCard
            className="flex h-[400px] items-center justify-center"
            style={{
              background: theme.background,
              color: theme.textColor,
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 10,
            }}
          >
            NO DATA FOUND
          </BitCard>
        </div>
      );
    }

    const tooltipRows = (point: Record<string, unknown>): TooltipRow[] =>
      repoNames.map((name, index) => ({
        color: theme.lineColors[index % theme.lineColors.length],
        label: name,
        value: formatStars(Number(point[name] ?? 0)),
      }));

    return (
      <div ref={ref} style={chartStyle}>
        <BitCard
          className="relative overflow-hidden p-4"
          style={{
            background: theme.background,
            color: theme.textColor,
            fontFamily: "'Press Start 2P', monospace",
          }}
        >
          <div className="mb-3 flex flex-wrap gap-4 text-[8px]">
            {legendItems.map((item) => (
              <div
                className={cn(
                  "flex min-w-0 items-center gap-1.5",
                  // A single repo gets the full row; capping widths only keeps
                  // side-by-side legends from crowding each other out.
                  legendItems.length > 1 && "max-w-[220px]"
                )}
                key={item.name}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0"
                  style={{
                    background: item.color,
                    border: `2px solid ${theme.background}`,
                    outline: `1px solid ${item.color}`,
                  }}
                />
                <span className="truncate" data-legend-label title={item.name}>
                  {item.name}
                </span>
                {/* Press Start 2P has no ★ glyph, so the ASCII star keeps the
                    count inside the pixel font instead of a fallback face. */}
                <span className="shrink-0 whitespace-nowrap opacity-75">
                  * {formatStars(item.stars)}
                </span>
              </div>
            ))}
          </div>

          <AreaChart
            aspectRatio="2 / 1"
            data={rows}
            margin={{ top: 24, right: 64, bottom: 36, left: 58 }}
            style={{ minHeight: "clamp(260px, 62vw, 360px)" }}
          >
            <Grid
              fadeHorizontal={false}
              fadeVertical={false}
              horizontal
              numTicksColumns={4}
              numTicksRows={4}
              stroke={theme.gridColor}
              strokeDasharray="2,6"
              strokeOpacity={0.72}
              strokeWidth={1.5}
              vertical
            />
            <YAxis />
            {repoNames.map((name, index) => (
              <Area
                curve={curveStepAfter}
                dataKey={name}
                fadeEdges={false}
                fill={theme.lineColors[index % theme.lineColors.length]}
                fillOpacity={
                  repoNames.length > 1
                    ? 0.34 / Math.sqrt(repoNames.length * 1.6)
                    : 0.34
                }
                gradientToOpacity={repoNames.length > 1 ? 0.02 : 0.07}
                key={name}
                showMarkers={false}
                stroke={theme.lineColors[index % theme.lineColors.length]}
                strokeLinecap="butt"
                strokeWidth={5}
              />
            ))}
            <PixelStartMarkers repoNames={repoNames} theme={theme} />
            <PixelEndMarkers repoNames={repoNames} theme={theme} />
            <PixelXAxis numTicks={4} />
            <StarChartEffect themeId={theme.id} />
            <ChartTooltip
              panelStyle={{
                background: theme.tooltipBg,
                border: `4px solid ${theme.tooltipBorder}`,
                borderRadius: 0,
                boxShadow: `0 0 0 2px ${theme.background}`,
                color: theme.tooltipText,
              }}
              rows={(point) => [
                {
                  color: theme.tooltipBorder,
                  label: formatChartDate(point.date as Date),
                  value: formatFullDate(point.date as Date),
                },
                ...tooltipRows(point),
              ]}
              showDatePill={false}
            />
          </AreaChart>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `repeating-linear-gradient(
                0deg,
                transparent,
                transparent 2px,
                ${theme.background}33 2px,
                ${theme.background}33 4px
              )`,
              opacity: 0.16,
            }}
          />
        </BitCard>
      </div>
    );
  }
);
