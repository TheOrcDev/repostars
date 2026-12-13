import { scaleLinear, scaleSymlog } from "d3-scale";
import { curveLinear, curveStepAfter, line } from "d3-shape";
import type { ChartTheme } from "@/lib/themes";
import {
  calendarTicks,
  formatAxisTick,
  formatTooltipDate,
  getStarChartLook,
  niceStarTicks,
} from "../star-chart-look";
import { interpolateStarsAt, type RepoChartData } from "../star-history-data";
import { lineColors, type Options } from "./options";

const day = 86_400_000;
const days = { "30d": 30, "90d": 90, "1y": 365, "3y": 1095 };
const launchLabel = (ms: number) =>
  ms > 0 && ms < day
    ? `${Math.floor(ms / 3_600_000)}h`
    : `Day ${Math.floor(ms / day)}`;
export function timeline(repos: RepoChartData[], options: Options) {
  const launch = options.align === "launch";
  const series = repos.map((repo) => {
    const first = Date.parse(repo.data[0]?.date ?? "1970-01-01");
    const offset = launch ? first : 0;
    const last = Date.parse(repo.data.at(-1)?.date ?? "1970-01-01");
    const value = (time: number) =>
      interpolateStarsAt(repo.data, time + offset, {
        step: options.style === "steps",
      });
    return {
      ...repo,
      offset,
      first: first - offset,
      last: last - offset,
      value,
    };
  });
  const populated = series.filter((s) => s.data.length);
  const min = populated.length ? Math.min(...populated.map((s) => s.first)) : 0;
  const max = Math.max(min + 1, ...populated.map((s) => s.last));
  const span = options.span === "all" ? max - min : days[options.span] * day;
  const left = launch ? min : Math.max(min, max - span);
  const right = launch ? Math.min(max, min + span) : max;
  const [start, end] = options.zoom.map(
    (n) => left + ((right - left) * n) / 1000
  );
  const label = (t: number) =>
    launch ? launchLabel(t) : formatTooltipDate(new Date(t), end - start);
  return { start, end, label, series };
}
export function layout(width: number, height: number, count: number) {
  const narrow = width < 540;
  const pad = narrow ? 16 : 30;
  const columns = Math.min(
    count,
    Math.max(1, Math.floor((width - 2 * pad) / 150))
  );
  const rows = Math.ceil(count / columns);
  const row = narrow ? 65 : 80;
  const top = 72 + rows * row;
  return {
    pad,
    columns,
    row,
    top,
    left: pad + 47,
    right: width - pad - (narrow ? 4 : 56),
    bottom: height - 44,
    narrow,
  };
}
export function buildModel(
  repos: RepoChartData[],
  theme: ChartTheme,
  options: Options,
  width: number,
  height: number
) {
  const { start, end, label, series } = timeline(repos, options);
  const colors = lineColors(
    repos.map((r) => r.name),
    theme,
    options
  );
  const box = layout(width, height, repos.length);
  const { top, left, right, bottom } = box;
  const x = scaleLinear([start, end], [left, right]);
  let min =
    options.span === "all" && !options.zoom[0]
      ? 0
      : Math.min(...series.map((s) => s.value(start)));
  // Use the entire visible series to allow for corrections in star totals.
  let max = Math.max(min + 1, ...series.map((s) => s.value(end)));
  for (const s of series) {
    for (const point of s.data) {
      const t = Date.parse(point.date) - s.offset;
      if (t >= start && t <= end) {
        max = Math.max(max, point.stars);
        min = Math.min(min, point.stars);
      }
    }
  }
  const log = options.scale === "log";
  const floor = Math.max(0, Math.floor(min - (max - min) * 0.08));
  const y = (log ? scaleSymlog() : scaleLinear())
    .domain([floor, max])
    .range([bottom, top]);
  // Sample the logarithmic axis in screen space, including zoomed domains.
  const ticks = log
    ? Array.from({ length: 6 }, (_, i) =>
        Math.round(y.invert(bottom + ((top - bottom) * i) / 5))
      )
    : niceStarTicks(max - floor, 5).map((v) => floor + v);
  const limit = Math.max(2, Math.floor((right - left) / 86));
  const calendar = calendarTicks(new Date(start), new Date(end), limit);
  const unit = end - start < 3 * day ? day / 24 : day;
  const times =
    options.align === "launch"
      ? niceStarTicks((end - start) / unit, limit)
          .map((n) => {
            const time = start + n * unit;
            return { time, text: label(time) };
          })
          .filter((t) => t.time <= end)
      : calendar.ticks.map((date, i) => ({
          time: +date,
          text: formatAxisTick(date, calendar.grain, i === 0),
        }));
  const draw = line<[number, number]>().curve(
    options.style === "steps" ? curveStepAfter : curveLinear
  );
  const lines = series.map((s, i) => {
    const from = Math.max(start, s.first);
    const to = Math.min(end, s.last);
    const points: [number, number][] = [[x(from), y(s.value(from))]];
    for (const point of s.data) {
      const t = Date.parse(point.date) - s.offset;
      if (t > from && t < to) {
        points.push([x(t), y(point.stars)]);
      }
    }
    points.push([x(to), y(s.value(to))]);
    const path = to < from || !s.data.length ? "" : draw(points);
    const fill = path ? `${path}L${x(to)},${bottom}H${x(from)}Z` : "";
    const mark = [1_000_000, 100_000, 50_000, 10_000, 5000, 1000, 100].find(
      (n) => n > s.value(from) && n <= s.value(to)
    );
    const hit =
      mark && !s.estimated
        ? s.data.find(
            (p) =>
              p.stars >= mark &&
              Date.parse(p.date) - s.offset >= from &&
              Date.parse(p.date) - s.offset <= to
          )
        : undefined;
    const milestone =
      hit && mark
        ? { x: x(Date.parse(hit.date) - s.offset), y: y(hit.stars), mark }
        : null;
    return { ...s, from, to, path, fill, color: colors[i], milestone };
  });
  return {
    box,
    width,
    height,
    lines,
    // The theme's own character (label ink, grid, fill depth, glow, tags)
    // stays underneath every studio style and palette.
    look: getStarChartLook(theme),
    theme,
    options,
    start,
    end,
    label,
    ticks: ticks.filter((tick, i) => i === 0 || y(ticks[i - 1]) - y(tick) > 14),
    times: times.filter(
      (tick, i) =>
        (i === 0 || tick.text !== times[i - 1].text) &&
        (!box.narrow || x(tick.time) < width - 32)
    ),
    x,
    y,
  };
}
export type Model = ReturnType<typeof buildModel>;
