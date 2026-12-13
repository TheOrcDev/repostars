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
import { use, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { preloadChartEffects } from "@/components/charts/star-chart-effect";
import type { RepoChartData } from "@/components/charts/star-history-data";
import { readmeEmbedCode } from "@/lib/readme-embed";
import { type ChartTheme, themes } from "@/lib/themes";
import type { ExampleData } from "./example";

const StarChart = dynamic(() =>
  import("./star-chart").then((m) => m.StarChart)
);

function LivePlot({
  series,
  theme,
}: {
  series: RepoChartData[];
  theme: ChartTheme;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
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
  return (
    <div className="plot" ref={ref}>
      {visible && <StarChart preview repos={series} theme={theme} />}
    </div>
  );
}

export function Comparison({
  example,
  theme,
  onThemeChange,
}: {
  example: ExampleData;
  theme: ChartTheme;
  onThemeChange: (id: string) => void;
}) {
  const { names: repos, series } = use(example);
  const [replay, setReplay] = useState(0);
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
        style={{ backgroundColor: theme.background, color: theme.tooltipText }}
      >
        <div className="preview-head">
          <div className="legend">
            {series?.map(({ name, data }, i) => (
              <div key={name}>
                <div className="series-name">
                  <span
                    style={{
                      background: theme.lineColors[i],
                      color: theme.lineColors[i],
                    }}
                  />
                  {name}
                </div>
                <div className="total">
                  <Star
                    fill="currentColor"
                    size={17}
                    style={{ color: theme.lineColors[i] }}
                  />
                  {data.at(-1)?.stars.toLocaleString("en-US")}
                </div>
              </div>
            ))}
          </div>
          <div className="controls">
            {series && (
              <button
                aria-label="Replay chart reveal"
                className="motion-reduce:hidden"
                onClick={() => setReplay((n) => n + 1)}
                title="Replay chart reveal"
                type="button"
              >
                <RotateCcw size={16} />
              </button>
            )}
            <label>
              <Palette size={16} />
              {theme.name}
              <ChevronDown size={14} />
              <select
                aria-label="Preview chart theme"
                onChange={(event) => onThemeChange(event.target.value)}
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
        {series ? (
          <LivePlot
            key={`${theme.id}-${replay}`}
            series={series}
            theme={theme}
          />
        ) : (
          <p className="p-8">
            Preview unavailable. Open the chart to retry Ollama and LangChain.
          </p>
        )}
      </div>
      <div className="preview-foot">
        <p>
          Explore {Object.keys(themes).length} themes, export a PNG or share a
          link.
        </p>
        <button onClick={copyEmbed} type="button">
          <CodeXml size={17} />
          Copy Ollama README embed
        </button>
      </div>
    </section>
  );
}
