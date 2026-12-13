import { curveMonotoneX, line } from "d3-shape";
import {
  calendarTicks,
  formatAxisTick,
  formatCompactStars,
  getStarChartLook,
  niceStarTicks,
  seriesFillOpacity,
  spreadLabels,
  withAlpha,
} from "@/components/charts/star-chart-look";
import {
  LOGO_AREA_POINTS,
  LOGO_AREA_STROKE,
  LOGO_GAP_STROKE,
  LOGO_LINE_POINTS,
  LOGO_VIEW_BOX,
} from "@/lib/logo-geometry";
import type { OgChart, OgSeries } from "@/lib/og/load-og-repos";
import type { ChartTheme } from "@/lib/themes";

/**
 * The site's own share image (what a bare https://repostars.dev link shows):
 * the landing's night sky, headline and a glass chart card in the live chart
 * style. Rendered offline by `scripts/render-site-og.mts` into a static JPEG,
 * because a photo background as PNG would weigh well over a megabyte.
 *
 * Satori rules apply: multi-child elements are flex, no text inside SVG, no
 * CSS filters. Layout is absolute pixels on a 1200×630 frame.
 */
export const SITE_OG_WIDTH = 1200;
export const SITE_OG_HEIGHT = 630;

export const SITE_OG_FONT = {
  accent: "Instrument Serif",
  sans: "Geist",
} as const;

const SIDE = 56;
const CARD_WIDTH = 1004;
const CARD_LEFT = (SITE_OG_WIDTH - CARD_WIDTH) / 2;
const CARD_TOP = 274;
const CARD_PAD = 8;
/** The card runs off the bottom edge like the landing preview below the fold. */
const CARD_HEIGHT = SITE_OG_HEIGHT - CARD_TOP + 60;
const SHOWCASE_PAD_X = 24;
const SHOWCASE_WIDTH = CARD_WIDTH - CARD_PAD * 2;
const INNER_WIDTH = SHOWCASE_WIDTH - SHOWCASE_PAD_X * 2;
const LEGEND_TOP = 22;
const CHART_TOP = 104;
const Y_AXIS_WIDTH = 50;
const END_TAG_WIDTH = 84;
const PLOT_WIDTH = INNER_WIDTH - Y_AXIS_WIDTH - END_TAG_WIDTH;
const PLOT_HEIGHT = 196;
const X_LABEL_WIDTH = 120;
const X_LABEL_GAP = 12;
const LABEL_SIZE = 15;
const LINE_WIDTH = 3.5;
const GLOW_PAD = 40;
/**
 * A wide halo plus a tight core. The live chart's single blur reads as a
 * plain line once the card shrinks to a feed thumbnail, so the share image
 * glows a little harder.
 */
const GLOW_LAYERS = [
  { blur: 12, id: "site-glow-halo", strength: 1, width: 3.4 },
  { blur: 4, id: "site-glow-core", strength: 1.3, width: 1.8 },
] as const;
const Y_HEADROOM = 1.12;
const TAG_HEIGHT = 30;
const TAG_GAP = 36;

const HEADLINE_SIZE = 88;
/** Same ratio as `.summit em` on the landing. */
const ACCENT_SCALE = 1.13;

const INK = "#ffffff";
const ACCENT_INK = "#d5c9ff";
const LOGO_INK = "#c7c1ff";

export interface SiteOgCardProps {
  /** `data:` URL of the sky photo, already cropped to 1200×630. */
  background: string;
  chart: OgChart;
  theme: ChartTheme;
}

function LogoMark({ size }: { size: number }) {
  return (
    <svg aria-hidden="true" height={size} viewBox={LOGO_VIEW_BOX} width={size}>
      <defs>
        <mask id="site-logo-gap">
          <rect fill="#fff" height="64" width="64" />
          <polyline
            fill="none"
            points={LOGO_LINE_POINTS}
            stroke="#000"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={LOGO_GAP_STROKE}
          />
        </mask>
      </defs>
      <polygon
        fill={LOGO_INK}
        mask="url(#site-logo-gap)"
        points={LOGO_AREA_POINTS}
        stroke={LOGO_INK}
        strokeLinejoin="round"
        strokeWidth={LOGO_AREA_STROKE}
      />
    </svg>
  );
}

function StarIcon({ color, size }: { color: string; size: number }) {
  return (
    <svg aria-hidden="true" height={size} viewBox="0 0 24 24" width={size}>
      <path
        d="M12 2.4l2.95 6.3 6.9.85-5.1 4.7 1.35 6.85L12 17.7l-6.1 3.4 1.35-6.85-5.1-4.7 6.9-.85z"
        fill={color}
      />
    </svg>
  );
}

function Masthead() {
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        justifyContent: "space-between",
        left: SIDE,
        position: "absolute",
        top: 34,
        width: SITE_OG_WIDTH - SIDE * 2,
      }}
    >
      <div style={{ alignItems: "center", display: "flex", gap: 12 }}>
        <LogoMark size={34} />
        <div
          style={{
            color: INK,
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: -0.6,
          }}
        >
          RepoStars
        </div>
      </div>
      <div
        style={{
          background: "#141b3299",
          border: "1px solid #ffffff45",
          borderRadius: 100,
          color: INK,
          display: "flex",
          fontSize: 19,
          fontWeight: 500,
          letterSpacing: -0.2,
          padding: "7px 18px",
        }}
      >
        repostars.dev
      </div>
    </div>
  );
}

function Headline() {
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        flexDirection: "column",
        left: 0,
        position: "absolute",
        top: 84,
        width: SITE_OG_WIDTH,
      }}
    >
      <div
        style={{
          alignItems: "baseline",
          color: INK,
          display: "flex",
          fontSize: HEADLINE_SIZE,
          fontWeight: 600,
          letterSpacing: -0.061 * HEADLINE_SIZE,
          lineHeight: 1.08,
          textShadow: "0 3px 20px #00000055",
        }}
      >
        <div style={{ display: "flex" }}>GitHub star</div>
        <div
          style={{
            color: ACCENT_INK,
            display: "flex",
            fontFamily: SITE_OG_FONT.accent,
            fontSize: HEADLINE_SIZE * ACCENT_SCALE,
            fontWeight: 400,
            letterSpacing: -0.031 * HEADLINE_SIZE * ACCENT_SCALE,
            marginLeft: 22,
            paddingRight: 8,
          }}
        >
          history
        </div>
      </div>
      <div
        style={{
          color: "#f2f4ff",
          display: "flex",
          fontSize: 25,
          letterSpacing: -0.5,
          marginTop: 10,
          textShadow: "0 1px 6px #030d26",
        }}
      >
        Track growth and compare up to five GitHub repositories.
      </div>
    </div>
  );
}

function Legend({ series }: { series: OgSeries[] }) {
  return (
    <div
      style={{
        alignItems: "flex-start",
        display: "flex",
        justifyContent: "space-between",
        left: SHOWCASE_PAD_X,
        position: "absolute",
        top: LEGEND_TOP,
        width: INNER_WIDTH,
      }}
    >
      <div style={{ display: "flex", gap: 44 }}>
        {series.map((entry) => (
          <div
            key={entry.name}
            style={{ display: "flex", flexDirection: "column", gap: 4 }}
          >
            <div
              style={{
                alignItems: "center",
                color: "#ececf4",
                display: "flex",
                fontSize: 17,
                fontWeight: 500,
                gap: 9,
                letterSpacing: -0.3,
              }}
            >
              <div
                style={{
                  background: entry.color,
                  borderRadius: 99,
                  boxShadow: `0 0 12px ${entry.color}`,
                  height: 10,
                  width: 10,
                }}
              />
              {entry.name}
            </div>
            <div
              style={{
                alignItems: "center",
                color: INK,
                display: "flex",
                fontSize: 34,
                fontWeight: 600,
                gap: 8,
                letterSpacing: -1.5,
                lineHeight: 1.15,
              }}
            >
              <StarIcon color={entry.color} size={21} />
              {entry.stars.toLocaleString("en-US")}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
        <div
          style={{
            alignItems: "center",
            background: "#ffffff0d",
            border: "1px solid #ffffff38",
            borderRadius: 11,
            color: "#ececf4",
            display: "flex",
            fontSize: 16,
            fontWeight: 500,
            gap: 8,
            height: 40,
            padding: "0 15px",
          }}
        >
          <div
            style={{
              background: series[0]?.color ?? INK,
              borderRadius: 99,
              height: 9,
              width: 9,
            }}
          />
          20 themes
        </div>
        <div
          style={{
            alignItems: "center",
            background: "#f6f7ff",
            borderRadius: 11,
            color: "#191935",
            display: "flex",
            fontSize: 16,
            fontWeight: 600,
            height: 40,
            padding: "0 16px",
          }}
        >
          Open chart ↗
        </div>
      </div>
    </div>
  );
}

function scaleX(index: number, count: number) {
  return (index / Math.max(1, count - 1)) * PLOT_WIDTH;
}

function scaleY(value: number, maxValue: number) {
  return PLOT_HEIGHT - (value / Math.max(1, maxValue)) * PLOT_HEIGHT;
}

function seriesPath(entry: OgSeries, maxValue: number) {
  const count = entry.values.length;
  return (
    line<number>()
      .x((_, index) => scaleX(index, count))
      .y((value) => scaleY(value, maxValue))
      .curve(curveMonotoneX)(entry.values) ?? ""
  );
}

function areaPath(entry: OgSeries, maxValue: number) {
  return `${seriesPath(entry, maxValue)} L${PLOT_WIDTH},${PLOT_HEIGHT} L0,${PLOT_HEIGHT} Z`;
}

function ChartSvg({
  chart,
  maxValue,
  theme,
}: {
  chart: OgChart;
  maxValue: number;
  theme: ChartTheme;
}) {
  const look = getStarChartLook(theme);
  const fillTop = seriesFillOpacity(look, chart.series.length);
  const gridYs = niceStarTicks(chart.maxValue)
    .filter((tick) => tick > 0)
    .map((tick) => scaleY(tick, maxValue));

  return (
    <svg
      aria-hidden="true"
      height={PLOT_HEIGHT + GLOW_PAD * 2}
      viewBox={`${-GLOW_PAD} ${-GLOW_PAD} ${PLOT_WIDTH + GLOW_PAD * 2} ${PLOT_HEIGHT + GLOW_PAD * 2}`}
      width={PLOT_WIDTH + GLOW_PAD * 2}
    >
      <defs>
        {chart.series.map((entry, index) => (
          <linearGradient
            id={`site-area-${index}`}
            key={entry.name}
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            <stop offset="0%" stopColor={entry.color} stopOpacity={fillTop} />
            <stop offset="100%" stopColor={entry.color} stopOpacity="0" />
          </linearGradient>
        ))}
        {GLOW_LAYERS.map((layer) => (
          <filter
            filterUnits="userSpaceOnUse"
            height={PLOT_HEIGHT + GLOW_PAD * 2}
            id={layer.id}
            key={layer.id}
            width={PLOT_WIDTH + GLOW_PAD * 2}
            x={-GLOW_PAD}
            y={-GLOW_PAD}
          >
            <feGaussianBlur stdDeviation={layer.blur} />
          </filter>
        ))}
      </defs>
      {gridYs.map((y) => (
        <line
          key={y}
          stroke={look.gridColor}
          strokeWidth={1}
          x1="0"
          x2={PLOT_WIDTH}
          y1={y}
          y2={y}
        />
      ))}
      <line
        stroke={look.baselineColor}
        strokeWidth={1.25}
        x1="0"
        x2={PLOT_WIDTH}
        y1={PLOT_HEIGHT}
        y2={PLOT_HEIGHT}
      />
      {chart.series.map((entry, index) => (
        <path
          d={areaPath(entry, maxValue)}
          fill={`url(#site-area-${index})`}
          key={`${entry.name}-area`}
        />
      ))}
      {GLOW_LAYERS.map((layer) => (
        <g
          filter={`url(#${layer.id})`}
          key={layer.id}
          opacity={look.glowOpacity * layer.strength}
        >
          {chart.series.map((entry) => (
            <path
              d={seriesPath(entry, maxValue)}
              fill="none"
              key={`${entry.name}-${layer.id}`}
              stroke={entry.color}
              strokeLinecap="round"
              strokeWidth={LINE_WIDTH * layer.width}
            />
          ))}
        </g>
      ))}
      {chart.series.map((entry) => (
        <path
          d={seriesPath(entry, maxValue)}
          fill="none"
          key={`${entry.name}-line`}
          stroke={entry.color}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={LINE_WIDTH}
        />
      ))}
      {chart.series.map((entry) => {
        const y = scaleY(entry.values.at(-1) ?? 0, maxValue);
        return (
          <g key={`${entry.name}-end`}>
            <circle
              cx={PLOT_WIDTH}
              cy={y}
              fill={withAlpha(entry.color, 0.24)}
              r={14}
            />
            <circle
              cx={PLOT_WIDTH}
              cy={y}
              fill={entry.color}
              r={6}
              stroke={theme.background}
              strokeWidth={3}
            />
          </g>
        );
      })}
    </svg>
  );
}

function Chart({ chart, theme }: { chart: OgChart; theme: ChartTheme }) {
  const look = getStarChartLook(theme);
  const maxValue = chart.maxValue * Y_HEADROOM;
  const plotLeft = SHOWCASE_PAD_X + Y_AXIS_WIDTH;
  const yTicks = niceStarTicks(chart.maxValue).map((value) => ({
    label: formatCompactStars(value),
    y: CHART_TOP + scaleY(value, maxValue),
  }));
  const first = chart.dates[0];
  const last = chart.dates.at(-1);
  const spanMs = first && last ? last.getTime() - first.getTime() : 0;
  const { grain, ticks } =
    first && last && spanMs > 0
      ? calendarTicks(first, last, 6)
      : { grain: "day" as const, ticks: [] as Date[] };
  const xTicks = ticks.map((date, index) => ({
    center:
      ((date.getTime() - (first?.getTime() ?? 0)) / Math.max(1, spanMs)) *
      PLOT_WIDTH,
    label: formatAxisTick(date, grain, index === 0),
  }));
  const endYs = chart.series.map(
    (entry) => CHART_TOP + scaleY(entry.values.at(-1) ?? 0, maxValue)
  );
  const tagYs = spreadLabels(
    endYs,
    TAG_GAP,
    CHART_TOP,
    CHART_TOP + PLOT_HEIGHT
  );

  return (
    <>
      {yTicks.map((tick) => (
        <div
          key={`y-${tick.label}`}
          style={{
            color: look.labelColor,
            display: "flex",
            fontSize: LABEL_SIZE,
            justifyContent: "flex-end",
            left: SHOWCASE_PAD_X,
            position: "absolute",
            top: tick.y - LABEL_SIZE * 0.7,
            width: Y_AXIS_WIDTH - 14,
          }}
        >
          {tick.label}
        </div>
      ))}
      <div
        style={{
          display: "flex",
          left: plotLeft - GLOW_PAD,
          position: "absolute",
          top: CHART_TOP - GLOW_PAD,
        }}
      >
        <ChartSvg chart={chart} maxValue={maxValue} theme={theme} />
      </div>
      {xTicks.map((tick) => (
        <div
          key={`x-${tick.label}`}
          style={{
            color: look.labelColor,
            display: "flex",
            fontSize: LABEL_SIZE,
            justifyContent: "center",
            left: plotLeft + tick.center - X_LABEL_WIDTH / 2,
            position: "absolute",
            top: CHART_TOP + PLOT_HEIGHT + X_LABEL_GAP,
            width: X_LABEL_WIDTH,
          }}
        >
          {tick.label}
        </div>
      ))}
      {chart.series.map((entry, index) => (
        <div
          key={`tag-${entry.name}`}
          style={{
            alignItems: "center",
            background: entry.color,
            borderRadius: 9,
            boxShadow: `0 0 18px ${withAlpha(entry.color, 0.45)}`,
            color: look.tagText,
            display: "flex",
            fontSize: 18,
            fontWeight: 600,
            height: TAG_HEIGHT,
            left: plotLeft + PLOT_WIDTH + 22,
            letterSpacing: -0.3,
            padding: "0 10px",
            position: "absolute",
            top: (tagYs[index] ?? endYs[index] ?? 0) - TAG_HEIGHT / 2,
          }}
        >
          {formatCompactStars(entry.stars)}
        </div>
      ))}
    </>
  );
}

function PreviewCard({ chart, theme }: { chart: OgChart; theme: ChartTheme }) {
  return (
    <div
      style={{
        background:
          "linear-gradient(145deg, #ffffff38, #ffffff08 43%, #8a85ff26), #0c1022e0",
        borderRadius: 28,
        boxShadow: "0 28px 80px -24px #000000aa, 0 0 0 1px #ffffff1c",
        display: "flex",
        height: CARD_HEIGHT,
        left: CARD_LEFT,
        padding: CARD_PAD,
        position: "absolute",
        top: CARD_TOP,
        width: CARD_WIDTH,
      }}
    >
      <div
        style={{
          backgroundColor: theme.background,
          backgroundImage:
            "radial-gradient(ellipse at 75% 5%, #8278ed24, #8278ed00 70%)",
          borderRadius: 21,
          boxShadow: "inset 0 0 0 1px #ffffff19",
          display: "flex",
          height: CARD_HEIGHT - CARD_PAD * 2,
          position: "relative",
          width: SHOWCASE_WIDTH,
        }}
      >
        <Legend series={chart.series} />
        <Chart chart={chart} theme={theme} />
      </div>
    </div>
  );
}

export function SiteOgCard({ background, chart, theme }: SiteOgCardProps) {
  return (
    <div
      style={{
        background: "#101a31",
        display: "flex",
        fontFamily: SITE_OG_FONT.sans,
        height: SITE_OG_HEIGHT,
        position: "relative",
        width: SITE_OG_WIDTH,
      }}
    >
      {/* biome-ignore lint/performance/noImgElement: Satori renders plain <img> only. */}
      <img
        alt=""
        height={SITE_OG_HEIGHT}
        src={background}
        style={{ left: 0, position: "absolute", top: 0 }}
        width={SITE_OG_WIDTH}
      />
      {/* The landing's dark-mode scrim: dim the top, pool shade behind the headline. */}
      <div
        style={{
          backgroundImage:
            "linear-gradient(180deg, #04081399 0%, #04081300 34%, #070b2000 62%, #0b0b17cc 100%)",
          display: "flex",
          height: SITE_OG_HEIGHT,
          left: 0,
          position: "absolute",
          top: 0,
          width: SITE_OG_WIDTH,
        }}
      />
      <div
        style={{
          backgroundImage:
            "radial-gradient(ellipse 46% 40% at 50% 26%, #05081cc0, #05081c00)",
          display: "flex",
          height: SITE_OG_HEIGHT,
          left: 0,
          position: "absolute",
          top: 0,
          width: SITE_OG_WIDTH,
        }}
      />
      <Masthead />
      <Headline />
      <PreviewCard chart={chart} theme={theme} />
    </div>
  );
}
