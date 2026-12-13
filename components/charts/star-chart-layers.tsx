"use client";

import { curveMonotoneX } from "@visx/curve";
import { LinePath } from "@visx/shape";
import { memo, useId } from "react";
import { useChartStable } from "./chart-context";
import {
  calendarTicks,
  formatAxisTick,
  formatCompactStars,
  niceStarTicks,
  spreadLabels,
} from "./star-chart-look";

/**
 * SVG layers for the star chart. Each one is a direct `<AreaChart>` child;
 * the chart shell sorts children by `displayName`:
 * - `Grid` / `YAxis` / `XAxis` stay outside the reveal clip (always visible),
 * - `SeriesMarkers` render above the interaction overlay, unclipped,
 * - anything else (the glow) reveals with the lines.
 *
 * None of them take a `dataKey` prop, so the area chart never mistakes them
 * for a series. Decorations carry `data-shader-reveal-anchor` (or sit in
 * `.chart-grid`) so the Bklit shader lights only the real lines and fills.
 */

export interface StarSeries {
  color: string;
  key: string;
}

const TAG_HEIGHT = 20;
const TAG_GAP = 23;
const TAG_OFFSET = 12;
const TAG_CHAR_WIDTH = 6.7;
const TAG_PADDING = 14;
const X_LABEL_EDGE = 26;
const X_LABEL_MIN_SPACING = 78;

function useYTicks(target: number) {
  const { yScale } = useChartStable();
  const top = Number(yScale.domain()[1] ?? 0);
  // The y-domain is padded 10% above the tallest series; tick the data range.
  return niceStarTicks(top / 1.1, target).filter((tick) => tick <= top);
}

/** Horizontal hairlines at the y ticks plus a firmer baseline. */
export function StarGrid({
  baselineColor,
  color,
  dash,
  ticks: target = 4,
}: {
  baselineColor: string;
  color: string;
  dash?: string;
  ticks?: number;
}) {
  const { yScale, innerWidth, innerHeight } = useChartStable();
  const ticks = useYTicks(target);
  return (
    <g className="chart-grid">
      {ticks.map((tick) =>
        tick === 0 ? null : (
          <line
            key={tick}
            shapeRendering="crispEdges"
            stroke={color}
            strokeDasharray={dash}
            strokeWidth={1}
            x1={0}
            x2={innerWidth}
            y1={Math.round(yScale(tick) ?? 0) + 0.5}
            y2={Math.round(yScale(tick) ?? 0) + 0.5}
          />
        )
      )}
      <line
        shapeRendering="crispEdges"
        stroke={baselineColor}
        strokeWidth={1}
        x1={0}
        x2={innerWidth}
        y1={innerHeight + 0.5}
        y2={innerHeight + 0.5}
      />
    </g>
  );
}
StarGrid.displayName = "Grid";

export function StarYAxis({
  color,
  fontSize = 11,
  ticks: target = 4,
}: {
  color: string;
  fontSize?: number;
  ticks?: number;
}) {
  const { yScale, innerHeight } = useChartStable();
  const ticks = useYTicks(target);
  return (
    <g className="chart-grid">
      {ticks.map((tick) => (
        <text
          dominantBaseline="middle"
          fill={color}
          fontSize={fontSize}
          key={tick}
          style={{ fontVariantNumeric: "tabular-nums" }}
          textAnchor="end"
          x={-10}
          y={Math.max(0, Math.min(innerHeight, yScale(tick) ?? 0))}
        >
          {formatCompactStars(tick)}
        </text>
      ))}
    </g>
  );
}
StarYAxis.displayName = "YAxis";

export function StarXAxis({
  color,
  fontSize = 11,
}: {
  color: string;
  fontSize?: number;
}) {
  const { xScale, innerWidth, innerHeight } = useChartStable();
  const [start, end] = xScale.domain();
  if (!(start && end) || innerWidth <= 0) {
    return null;
  }
  const maxTicks = Math.max(2, Math.floor(innerWidth / X_LABEL_MIN_SPACING));
  const { grain, ticks } = calendarTicks(start, end, maxTicks);
  return (
    <g className="chart-grid">
      {ticks.map((date, index) => {
        const x = xScale(date) ?? 0;
        let anchor: "start" | "middle" | "end" = "middle";
        if (x < X_LABEL_EDGE) {
          anchor = "start";
        } else if (x > innerWidth - X_LABEL_EDGE) {
          anchor = "end";
        }
        return (
          <g key={date.getTime()}>
            <line
              shapeRendering="crispEdges"
              stroke={color}
              strokeOpacity={0.35}
              x1={Math.round(x) + 0.5}
              x2={Math.round(x) + 0.5}
              y1={innerHeight + 1}
              y2={innerHeight + 5}
            />
            <text
              fill={color}
              fontSize={fontSize}
              textAnchor={anchor}
              x={x}
              y={innerHeight + 21}
            >
              {formatAxisTick(date, grain, index === 0)}
            </text>
          </g>
        );
      })}
    </g>
  );
}
StarXAxis.displayName = "XAxis";

/**
 * A soft blurred copy of each line beneath it. Rendered inside the reveal
 * clip so the glow draws in with the stroke. The filter region is in user
 * space: a flat line has a zero-height bounding box, which would otherwise
 * collapse an objectBoundingBox filter to nothing.
 */
export const StarGlow = memo(function StarGlow({
  blur,
  opacity,
  series,
  strokeWidth,
}: {
  blur: number;
  opacity: number;
  series: StarSeries[];
  strokeWidth: number;
}) {
  const { renderData, xScale, yScale, xAccessor, innerWidth, innerHeight } =
    useChartStable();
  const filterId = `star-glow-${useId().replaceAll(":", "")}`;
  if (opacity <= 0 || blur <= 0) {
    return null;
  }
  const pad = blur * 4;
  return (
    <g data-shader-reveal-anchor="">
      <defs>
        <filter
          filterUnits="userSpaceOnUse"
          height={innerHeight + pad + 1}
          id={filterId}
          width={innerWidth + pad * 2}
          x={-pad}
          y={-pad}
        >
          <feGaussianBlur stdDeviation={blur} />
        </filter>
      </defs>
      <g filter={`url(#${filterId})`} opacity={opacity}>
        {series.map(({ color, key }) => (
          <LinePath
            curve={curveMonotoneX}
            data={renderData}
            fill="none"
            key={key}
            stroke={color}
            strokeLinecap="round"
            strokeWidth={strokeWidth * 2.2}
            x={(d) => xScale(xAccessor(d)) ?? 0}
            y={(d) => yScale(Number(d[key] ?? 0)) ?? 0}
          />
        ))}
      </g>
    </g>
  );
});
StarGlow.displayName = "StarGlow";

/**
 * The latest point of each line: a glowing dot with a slow pulse, and a
 * value tag in the right margin (spread so tags never overlap, with a short
 * leader when a tag had to move). Shown once the reveal has finished.
 */
export function StarEndpoints({
  background,
  outline,
  series,
  showTags = true,
  tagText,
}: {
  background: string;
  outline: boolean;
  series: StarSeries[];
  showTags?: boolean;
  tagText: string;
}) {
  const {
    data,
    xScale,
    yScale,
    xAccessor,
    chartPhase,
    innerHeight,
    innerWidth,
  } = useChartStable();
  const latest = data.at(-1);
  if (!latest || chartPhase !== "ready") {
    return null;
  }
  const x = xScale(xAccessor(latest)) ?? innerWidth;
  const ys = series.map(({ key }) => yScale(Number(latest[key] ?? 0)) ?? 0);
  const tagYs = spreadLabels(
    ys,
    TAG_GAP,
    TAG_HEIGHT / 2 - 6,
    innerHeight - TAG_HEIGHT / 2 + 6
  );

  return (
    <g data-shader-reveal-anchor="" pointerEvents="none">
      {series.map(({ color, key }, index) => {
        const y = ys[index] ?? 0;
        const tagY = tagYs[index] ?? y;
        const label = formatCompactStars(Number(latest[key] ?? 0));
        const tagWidth = label.length * TAG_CHAR_WIDTH + TAG_PADDING;
        const delay = `${index * 70}ms`;
        return (
          <g key={key}>
            <circle
              className="star-endpoint-pulse"
              cx={x}
              cy={y}
              fill={color}
              r={4}
              style={{ animationDelay: delay }}
            />
            <circle cx={x} cy={y} fill={color} opacity={0.22} r={8} />
            <circle
              cx={x}
              cy={y}
              fill={color}
              r={4}
              stroke={background}
              strokeWidth={2}
            />
            {showTags ? (
              <g
                className="star-endpoint-tag"
                style={{ animationDelay: delay }}
              >
                {Math.abs(tagY - y) > 3 ? (
                  <path
                    d={`M${x + 6},${y} C${x + 10},${y} ${x + 8},${tagY} ${x + TAG_OFFSET},${tagY}`}
                    fill="none"
                    stroke={color}
                    strokeOpacity={0.55}
                    strokeWidth={1.25}
                  />
                ) : null}
                <rect
                  fill={outline ? background : color}
                  height={TAG_HEIGHT}
                  rx={6}
                  stroke={outline ? color : "none"}
                  strokeWidth={outline ? 1.25 : 0}
                  width={tagWidth}
                  x={x + TAG_OFFSET}
                  y={tagY - TAG_HEIGHT / 2}
                />
                <text
                  dominantBaseline="central"
                  fill={outline ? color : tagText}
                  fontSize={11}
                  fontWeight={650}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  textAnchor="middle"
                  x={x + TAG_OFFSET + tagWidth / 2}
                  y={tagY + 0.5}
                >
                  {label}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}
StarEndpoints.displayName = "SeriesMarkers";
