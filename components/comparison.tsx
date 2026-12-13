"use client";
import {
  ArrowUpRight,
  ChevronDown,
  CodeXml,
  Palette,
  Star,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useQueryState } from "nuqs";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { readmeEmbedCode } from "@/lib/readme-embed";
import { themes } from "@/lib/themes";

interface PreviewData {
  ceiling: number;
  end: number;
  series: { name: string; points: string; stars: number }[];
  start: number;
}

function Plot({ data, colors }: { data: PreviewData; colors: string[] }) {
  const { start, end, series, ceiling } = data;
  const years = Array.from(
    { length: new Date(end).getUTCFullYear() - 2015 },
    (_, i) => 2016 + i
  );
  return (
    <div className="plot">
      {[0, 1, 2, 3].map((i) => (
        <div className="rule" key={i} style={{ bottom: `${(i / 3) * 100}%` }}>
          <span>{i === 0 ? "0" : `${Math.round((i * ceiling) / 3000)}k`}</span>
        </div>
      ))}
      {years.map((year) => (
        <span
          className="year"
          key={year}
          style={{
            left: `${((Date.UTC(year, 0) - start) / (end - start)) * 100}%`,
          }}
        >
          {year}
        </span>
      ))}
      <svg
        aria-label="Cumulative GitHub stars since 2016"
        preserveAspectRatio="none"
        role="img"
        viewBox="0 0 1000 240"
      >
        {series.map(({ name, points }, i) => (
          <g key={name}>
            <defs>
              <linearGradient id={`area${i}`} x1="0" x2="0" y1="0" y2="1">
                <stop stopColor={colors[i]} stopOpacity=".23" />
                <stop offset="1" stopColor={colors[i]} stopOpacity=".01" />
              </linearGradient>
            </defs>
            <polygon
              fill={`url(#area${i})`}
              points={`0,240 ${points} 1000,240`}
            />
            <polyline
              fill="none"
              points={points}
              stroke={colors[i]}
              strokeLinejoin="round"
              strokeWidth="2.6"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}
      </svg>
      {series.map(({ name, stars }, i) => (
        <span
          className="endpoint"
          key={name}
          style={{
            bottom: `${(stars / ceiling) * 100}%`,
            background: colors[i],
          }}
        />
      ))}
    </div>
  );
}

const subscribe = () => () => undefined;
export function Comparison({ data }: { data?: PreviewData }) {
  const { resolvedTheme } = useTheme();
  const [selected, setSelected] = useQueryState("theme");
  // Server and hydration share the default until next-themes knows the stored mode.
  const mode = useSyncExternalStore(
    subscribe,
    () => resolvedTheme,
    () => "dark"
  );
  const theme =
    selected && Object.hasOwn(themes, selected)
      ? themes[selected]
      : (themes[mode || "dark"] ?? themes.dark);
  const repos = ["vercel/next.js", "tailwindlabs/tailwindcss"];
  async function copyEmbed() {
    try {
      await navigator.clipboard.writeText(readmeEmbedCode(repos, theme.id));
      toast.success("Next.js README embed copied");
    } catch {
      toast.error("Couldn’t copy the embed");
    }
  }
  return (
    <section aria-label="Example comparison" className="preview">
      <div className="preview-head">
        <div className="legend">
          {data?.series.map(({ name, stars }, i) => (
            <div key={name}>
              <span
                className="size-2.5 rounded-full"
                style={{ background: theme.lineColors[i] }}
              />
              {name}
              <span className="total">
                <Star fill="currentColor" size={13} />
                {stars.toLocaleString("en-US")}
              </span>
            </div>
          ))}
        </div>
        <div className="controls">
          <label>
            <Palette size={16} />
            {theme.name}
            <ChevronDown size={14} />
            <select
              aria-label="Preview chart theme"
              onChange={(event) => setSelected(event.target.value)}
              value={theme.id}
            >
              {Object.values(themes).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <a href={`/?repos=${repos.join(",")}&theme=${theme.id}`}>
            Open chart <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
      {data ? (
        <div
          className="canvas"
          style={{ background: theme.background, color: theme.tooltipText }}
        >
          <Plot colors={theme.lineColors} data={data} />
        </div>
      ) : (
        <p className="p-8">
          Preview unavailable. Open the chart to retry Next.js and Tailwind CSS.
        </p>
      )}
      <div className="preview-foot">
        <p>
          Explore {Object.keys(themes).length} themes, export a PNG or share a
          link.
        </p>
        <button onClick={copyEmbed} type="button">
          <CodeXml size={17} />
          Copy Next.js README embed
        </button>
      </div>
    </section>
  );
}
