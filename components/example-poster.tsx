import type { CSSProperties } from "react";
import {
  POSTER_BOX,
  type PosterGeometry,
} from "@/components/charts/example-poster-geometry";
import {
  END_TAG,
  endTagWidth,
  getStarChartLook,
  PREVIEW_MARGIN,
  seriesFillOpacity,
  starStrokeWidth,
  withAlpha,
} from "@/components/charts/star-chart-look";
import type { ChartTheme } from "@/lib/themes";

/**
 * The landing example chart as plain server-rendered SVG: visible on first
 * paint, before any JavaScript, with a short CSS reveal. It mirrors the
 * preview `StarChart` (same data, scales, colours, glow and end tags), which
 * replaces it once hydrated. Geometry: `example-poster-geometry.ts`.
 */

const VIEW_BOX = `0 0 ${POSTER_BOX} ${POSTER_BOX}`;
const LABEL_SIZE = 11;

type PosterStyle = CSSProperties & Record<`--${string}`, string>;

const lineId = (i: number) => `example-poster-line-${i}`;
const areaId = (i: number) => `example-poster-area-${i}`;

/**
 * Series paths, drawn once and shared by every poster on the page (the
 * light and dark posters reference them with `<use>`).
 */
export function ExamplePosterPaths({ geometry }: { geometry: PosterGeometry }) {
  return (
    <svg aria-hidden="true" className="example-poster-paths">
      <defs>
        {geometry.lines.map((d, i) => (
          <path
            d={d}
            id={lineId(i)}
            key={lineId(i)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {geometry.areas.map((d, i) => (
          <path d={d} id={areaId(i)} key={areaId(i)} />
        ))}
      </defs>
    </svg>
  );
}

export function ExamplePoster({
  geometry,
  mode,
  theme,
}: {
  geometry: PosterGeometry;
  /** Set when the page does not know the theme yet: CSS shows one mode. */
  mode?: "dark" | "light";
  theme: ChartTheme;
}) {
  const look = getStarChartLook(theme);
  const count = geometry.lines.length;
  const colors = geometry.lines.map(
    (_, i) => theme.lineColors[i % theme.lineColors.length]
  );
  const strokeWidth = starStrokeWidth(count);
  const fillOpacity = seriesFillOpacity(look, count);
  const labelColor = withAlpha(theme.tooltipText, 0.62);
  const gridColor = withAlpha(theme.tooltipText, 0.09);
  const baselineColor = withAlpha(theme.tooltipText, 0.22);
  const dash = theme.id === "terminal" ? "2 4" : undefined;
  const glow = look.glowOpacity > 0 && look.glowBlur > 0;
  const plotStyle: PosterStyle = {
    inset: `${PREVIEW_MARGIN.top}px ${PREVIEW_MARGIN.right}px ${PREVIEW_MARGIN.bottom}px ${PREVIEW_MARGIN.left}px`,
  };
  const idPrefix = `poster-${theme.id}`;

  return (
    <div aria-hidden="true" className="example-poster" data-poster-mode={mode}>
      <div className="example-poster-plot" data-poster-plot style={plotStyle}>
        <svg
          aria-hidden="true"
          className="example-poster-layer"
          preserveAspectRatio="none"
          viewBox={VIEW_BOX}
        >
          {geometry.yTicks.map(({ top, value }) =>
            value === 0 ? null : (
              <line
                key={value}
                shapeRendering="crispEdges"
                stroke={gridColor}
                strokeDasharray={dash}
                vectorEffect="non-scaling-stroke"
                x1={0}
                x2={POSTER_BOX}
                y1={top * 10}
                y2={top * 10}
              />
            )
          )}
          <line
            shapeRendering="crispEdges"
            stroke={baselineColor}
            vectorEffect="non-scaling-stroke"
            x1={0}
            x2={POSTER_BOX}
            y1={POSTER_BOX}
            y2={POSTER_BOX}
          />
        </svg>

        <div className="example-poster-layer example-poster-reveal">
          {glow ? (
            <svg
              aria-hidden="true"
              className="example-poster-layer"
              preserveAspectRatio="none"
              style={{
                filter: `blur(${look.glowBlur}px)`,
                opacity: look.glowOpacity,
              }}
              viewBox={VIEW_BOX}
            >
              {colors.map((color, i) => (
                <use
                  fill="none"
                  href={`#${lineId(i)}`}
                  key={`${color}-${i.toString()}`}
                  stroke={color}
                  strokeLinecap="round"
                  strokeWidth={strokeWidth * 2.2}
                />
              ))}
            </svg>
          ) : null}
          <svg
            aria-hidden="true"
            className="example-poster-layer"
            preserveAspectRatio="none"
            viewBox={VIEW_BOX}
          >
            <defs>
              {colors.map((color, i) => (
                <linearGradient
                  id={`${idPrefix}-fill-${i}`}
                  key={`${color}-${i.toString()}`}
                  x1="0%"
                  x2="0%"
                  y1="0%"
                  y2="100%"
                >
                  <stop
                    offset="0%"
                    style={{ stopColor: color, stopOpacity: fillOpacity }}
                  />
                  <stop
                    offset="100%"
                    style={{ stopColor: color, stopOpacity: 0 }}
                  />
                </linearGradient>
              ))}
            </defs>
            {colors.map((color, i) => (
              <g key={`${color}-${i.toString()}`}>
                <use
                  fill={`url(#${idPrefix}-fill-${i})`}
                  href={`#${areaId(i)}`}
                />
                <use
                  fill="none"
                  href={`#${lineId(i)}`}
                  stroke={color}
                  strokeLinecap="round"
                  strokeWidth={strokeWidth}
                />
              </g>
            ))}
          </svg>
        </div>

        {geometry.yTicks.map(({ label, top, value }) => (
          <svg
            aria-hidden="true"
            className="example-poster-mark"
            key={value}
            style={{ top: `${top}%` }}
          >
            <text
              dominantBaseline="middle"
              fill={labelColor}
              fontSize={LABEL_SIZE}
              style={{ fontVariantNumeric: "tabular-nums" }}
              textAnchor="end"
              x={-10}
            >
              {label}
            </text>
          </svg>
        ))}

        {geometry.xTicks.map((tick) => (
          <svg
            aria-hidden="true"
            className={`example-poster-mark example-poster-x ${tick.id}`}
            data-x={tick.buckets.map((b) => `b${b}`).join(" ")}
            key={tick.id}
            style={{ left: `${tick.left}%` }}
          >
            <line
              shapeRendering="crispEdges"
              stroke={labelColor}
              strokeOpacity={0.35}
              x1={0.5}
              x2={0.5}
              y1={1}
              y2={5}
            />
            <text
              fill={labelColor}
              fontSize={LABEL_SIZE}
              textAnchor="middle"
              y={21}
            >
              {tick.label}
            </text>
          </svg>
        ))}

        {geometry.ends.map((top, i) => {
          const color = colors[i];
          const offset = geometry.tagOffsets[i] ?? 0;
          const label = geometry.tags[i] ?? "";
          const tagWidth = endTagWidth(label);
          const delay = `calc(var(--poster-reveal) + ${i * 70}ms)`;
          return (
            <svg
              aria-hidden="true"
              className="example-poster-mark example-poster-end"
              key={`${color}-${i.toString()}`}
              style={{ top: `${top}%` }}
            >
              <g className="example-poster-dots">
                <circle
                  className="star-endpoint-pulse"
                  fill={color}
                  r={4}
                  style={{ animationDelay: delay }}
                />
                <circle fill={color} opacity={0.22} r={8} />
                <circle
                  fill={color}
                  r={4}
                  stroke={theme.background}
                  strokeWidth={2}
                />
              </g>
              <g
                className="star-endpoint-tag"
                style={{ animationDelay: delay }}
              >
                {Math.abs(offset) > 3 ? (
                  <path
                    d={`M6,0 C10,0 8,${offset} ${END_TAG.offset},${offset}`}
                    fill="none"
                    stroke={color}
                    strokeOpacity={0.55}
                    strokeWidth={1.25}
                  />
                ) : null}
                <rect
                  fill={look.outlineTags ? theme.background : color}
                  height={END_TAG.height}
                  rx={6}
                  stroke={look.outlineTags ? color : "none"}
                  strokeWidth={look.outlineTags ? 1.25 : 0}
                  width={tagWidth}
                  x={END_TAG.offset}
                  y={offset - END_TAG.height / 2}
                />
                <text
                  dominantBaseline="central"
                  fill={look.outlineTags ? color : look.tagText}
                  fontSize={LABEL_SIZE}
                  fontWeight={650}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                  textAnchor="middle"
                  x={END_TAG.offset + tagWidth / 2}
                  y={offset + 0.5}
                >
                  {label}
                </text>
              </g>
            </svg>
          );
        })}
      </div>
    </div>
  );
}
