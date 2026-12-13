import { memo, useId } from "react";
import type { ChartTheme } from "@/lib/themes";
import {
  formatCompactStars as compact,
  seriesFillOpacity,
  spreadLabels,
  withAlpha,
} from "../star-chart-look";
import type { Model } from "./model";

/**
 * The chart face: a theme's own font (Terminal's Courier, 8-Bit's pixel
 * face) or the site's chart font. Standalone files (SVG, PNG, video) cannot
 * resolve CSS variables or web fonts, so they name a system fallback.
 */
export function chartFont(theme: ChartTheme, standalone = false) {
  if (theme.fontFamily) {
    return theme.fontFamily;
  }
  return standalone
    ? "Geist, Arial, sans-serif"
    : "var(--font-chart), Geist, Arial, sans-serif";
}

function shortName(name: string, limit: number) {
  if (name.length <= limit) {
    return name;
  }
  const repo = name.split("/").at(-1) ?? name;
  return repo.length < limit - 2 ? `…/${repo}` : `${repo.slice(0, limit - 1)}…`;
}
const number = new Intl.NumberFormat("en-US");
const Layers = memo(function Layers({
  model,
  id,
}: {
  model: Model;
  id: string;
}) {
  const {
    lines,
    look,
    box,
    options,
    width,
    height,
    theme,
    x,
    y,
    times,
    ticks,
  } = model;
  const { left, right, top, bottom } = box;
  const terminal = theme.id === "terminal";
  const glow = options.style === "glow" && look.glowOpacity > 0;
  const hatch = options.style === "hatch";
  // Minimal keeps its flat lines: the theme sets the fill depth, the style
  // only decides whether there is a fill at all.
  const fillTop = seriesFillOpacity(look, lines.length);
  const filled = options.style !== "line" && fillTop > 0;
  return (
    <>
      <defs>
        <radialGradient cx="88%" cy="-10%" id={`${id}sky`} r="90%">
          <stop stopColor={lines[0].color} stopOpacity={look.surfaceGlow} />
          <stop offset=".65" stopColor={lines[0].color} stopOpacity="0" />
        </radialGradient>
        {terminal && (
          <pattern
            height="3"
            id={`${id}scan`}
            patternUnits="userSpaceOnUse"
            width="3"
          >
            <rect fill="#33ff33" fillOpacity=".03" height="1" width="3" />
          </pattern>
        )}
        <pattern
          height="6"
          id={`${id}stripe`}
          patternUnits="userSpaceOnUse"
          width="6"
        >
          <path
            d="M-1 1L1 -1M0 6L6 0M5 7L7 5"
            stroke="white"
            strokeWidth="1.5"
          />
        </pattern>
        <mask id={`${id}mask`}>
          <rect fill={`url(#${id}stripe)`} height={height} width={width} />
        </mask>
        {lines.map(({ name, color }, i) => (
          <linearGradient id={id + i} key={name} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor={color} stopOpacity={fillTop} />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      <rect fill={theme.background} height={height} width={width} />
      {look.surfaceGlow > 0 && (
        <rect fill={`url(#${id}sky)`} height={height} width={width} />
      )}
      {terminal && (
        <rect fill={`url(#${id}scan)`} height={height} width={width} />
      )}
      <g fill={look.labelColor} fontSize="11">
        {ticks.map((t) => (
          <g key={t} transform={`translate(0 ${y(t)})`}>
            {options.grid && (
              <path
                d={`M${left} 0H${right}`}
                stroke={look.gridColor}
                strokeDasharray={terminal ? "2 4" : "3 4"}
              />
            )}
            <text textAnchor="end" x={left - 9} y={4}>
              {model.y.domain()[0] > 0 ? number.format(t) : compact(t)}
            </text>
          </g>
        ))}
        {times.map(({ time, text }) => (
          <g key={time} transform={`translate(${x(time)} ${bottom})`}>
            {options.grid && (
              <path
                d={`M0 0V${top - bottom}`}
                stroke={withAlpha(theme.textColor, look.isLight ? 0.07 : 0.06)}
              />
            )}
            <path d="M0 0v5" stroke={look.baselineColor} />
            <text textAnchor="middle" y={23}>
              {text}
            </text>
          </g>
        ))}
        <path d={`M${left} ${bottom}H${right}`} stroke={look.baselineColor} />
      </g>
      <g clipPath={`url(#${id}clip)`} data-traces="">
        {lines.map(
          ({ color, path, fill, name }, i) =>
            path && (
              <g key={name}>
                {filled && <path d={fill} fill={`url(#${id + i})`} />}
                {hatch && (
                  <path
                    d={fill}
                    fill={color}
                    mask={`url(#${id}mask)`}
                    opacity={0.55 / Math.sqrt(lines.length)}
                  />
                )}
                {glow && (
                  <path
                    d={path}
                    fill="none"
                    // Dark themes glow, light ones barely, Terminal burns.
                    opacity={look.glowOpacity * 0.22}
                    stroke={color}
                    strokeLinejoin="round"
                    strokeWidth="10"
                  />
                )}
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeLinejoin="round"
                  strokeWidth={options.style === "line" ? 2 : 3}
                />
              </g>
            )
        )}
        {options.marks && <Milestones model={model} />}
      </g>
    </>
  );
});

function Milestones({ model }: { model: Model }) {
  const occupied: { x: number; y: number }[] = [];
  return model.lines.map(({ name, milestone: m, color }) => {
    if (!m || m.x > model.x(model.end) - 6) {
      return null;
    }
    const overlap = occupied.some(
      (p) => Math.abs(p.x - m.x) < 64 && Math.abs(p.y - m.y) < 26
    );
    occupied.push(m);
    return (
      <g key={name} transform={`translate(${m.x} ${m.y})`}>
        <circle
          fill={model.theme.background}
          r="4"
          stroke={color}
          strokeWidth="2"
        />
        {!overlap && (
          <>
            <path d="M0 -4v-12" stroke={color} />
            <rect
              fill={model.theme.background}
              height="20"
              rx="6"
              stroke={color}
              width="56"
              x="-28"
              y="-35"
            />
            <text
              fill={model.theme.tooltipText}
              fontSize="11"
              textAnchor="middle"
              y="-21"
            >
              ★ {compact(m.mark)}
            </text>
          </>
        )}
      </g>
    );
  });
}

export function growth(model: Model, index: number, time: number) {
  const { options, lines, start, label } = model;
  const { first, last, value, data } = lines[index];
  if (!data.length) {
    return "No stars yet";
  }
  if (time < first) {
    return "Before launch";
  }
  if (options.align === "launch" && time > last) {
    return `Last · ${label(last)}`;
  }
  const recent =
    (options.span === "all" || options.align === "launch") &&
    options.zoom[0] === 0 &&
    options.zoom[1] === 1000;
  const gain = value(time) - value(recent ? time - 30 * 86_400_000 : start);
  return `${gain >= 0 ? "+" : ""}${number.format(gain)} ${recent ? "in 30d" : "in range"}`;
}

function Legend({ model, time }: { model: Model; time: number }) {
  const { box, width, theme, lines, start, label, options } = model;
  const { pad, columns, narrow, row } = box;
  const cell = (width - 2 * pad) / columns;
  const ink = theme.tooltipText;
  const estimated = lines.some((l) => l.estimated);
  const heading = options.align === "launch" ? "SINCE LAUNCH" : "STAR HISTORY";
  return (
    <g fill={ink}>
      <g fontSize={narrow ? 10 : 11} fontWeight="600">
        <text letterSpacing="1.6" x={pad} y="25">
          {estimated ? "ESTIMATED" : heading}
          {options.scale === "log" ? " · LOG" : ""}
        </text>
        <text
          data-counter=""
          opacity=".76"
          textAnchor="end"
          x={width - pad}
          y="25"
        >
          {!narrow && `${label(start)}  —  `}
          {label(time)}
        </text>
      </g>
      {lines.map(({ name, color, value, first }, i) => {
        const current = value(time);
        const active = !lines[i].data.length || time >= first;
        return (
          <g
            key={name}
            transform={`translate(${pad + cell * (i % columns)} ${52 + Math.floor(i / columns) * row})`}
          >
            <rect fill={color} height="10" rx="3" width="10" y="-9" />
            <text fontSize={narrow ? 11 : 13} opacity=".86" x="16">
              <title>{name}</title>
              {shortName(name, Math.floor((cell - 24) / 8))}
            </text>
            <text
              data-counter=""
              fontSize={narrow ? 20 : 27}
              fontWeight="650"
              letterSpacing="-.7"
              y={narrow ? 23 : 31}
            >
              {active ? number.format(current) : "—"}
            </text>
            <text
              data-counter=""
              fill={model.look.labelColor}
              fontSize="11"
              y={narrow ? 39 : 51}
            >
              {growth(model, i, time)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Markers({ model, time }: { model: Model; time: number }) {
  const { lines, x, y, box, theme, end, look } = model;
  // Filled value tags, as before the studio; Terminal keeps its outlines.
  const outline = look.outlineTags;
  const positions = spreadLabels(
    lines.map((s) => y(s.value(time))),
    24,
    box.top,
    box.bottom
  );
  const cursor = x(time);
  return (
    <g data-markers="">
      {time < end && (
        <path
          d={`M${cursor} ${box.top}V${box.bottom}`}
          stroke={theme.tooltipText}
          strokeDasharray="3 3"
          strokeOpacity=".6"
        />
      )}
      {lines.map(({ name, value, to, from, color, path }, i) => {
        if (!path || time < from) {
          return null;
        }
        const stars = value(time);
        const cx = x(Math.min(time, to));
        const cy = y(stars);
        const dy = positions[i] - cy;
        return (
          <g key={name} transform={`translate(${cx} ${cy})`}>
            <circle fill={color} opacity=".2" r="10" />
            <circle
              fill={color}
              r="5"
              stroke={theme.background}
              strokeWidth="2"
            />
            {!box.narrow && time === end && to === end && (
              <g>
                <path d={`M5 0L11 ${dy}`} stroke={color} />
                <rect
                  fill={outline ? theme.background : color}
                  height="20"
                  rx="5"
                  stroke={color}
                  width="47"
                  x="11"
                  y={dy - 10}
                />
                <text
                  fill={outline ? theme.tooltipText : look.tagText}
                  fontSize="11"
                  fontWeight={outline ? undefined : 600}
                  textAnchor="middle"
                  x="34"
                  y={dy + 4}
                >
                  {compact(stars)}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function Artwork({
  model,
  progress = 1,
  inspect = false,
  standalone = false,
}: {
  model: Model;
  progress?: number;
  inspect?: boolean;
  /** Rendered for a file, where page fonts and CSS variables are absent. */
  standalone?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const { width, height, start, end, x, lines, theme } = model;
  const time = start + (end - start) * progress;
  const font = chartFont(theme, standalone);
  return (
    <svg
      aria-label={lines
        .map((l) => `${l.name} · ${number.format(l.value(end))} stars`)
        .join(", ")}
      // The attribute survives serialisation; the style resolves var().
      fontFamily={chartFont(theme, true)}
      height={height}
      role="img"
      style={{ fontFamily: font, fontVariantNumeric: "tabular-nums" }}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <clipPath id={`${id}clip`}>
          <rect
            height={height}
            width={inspect || progress === 1 ? width : x(time)}
          />
        </clipPath>
      </defs>
      <Layers id={id} model={model} />
      <Legend model={model} time={time} />
      <Markers model={model} time={time} />
    </svg>
  );
}
