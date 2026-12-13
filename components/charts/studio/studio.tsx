"use client";

import dynamic from "next/dynamic";
import { useQueryStates } from "nuqs";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getChartEffect } from "@/lib/chart-effects";
import type { ChartTheme } from "@/lib/themes";
import {
  ShaderEffectBoundary,
  useChartEffectsEnabled,
} from "../star-chart-effect";
import type { RepoChartData } from "../star-history-data";
import { Artwork } from "./artwork";
import { buildModel, layout } from "./model";
import { studioParams } from "./options";
import { Panel } from "./panel";

const StudioReveal = dynamic(() => import("./reveal"), { ssr: false });
const Insights = dynamic(() =>
  import("@/components/star-companion-charts").then(
    (m) => m.StarCompanionCharts
  )
);

function usePlayback(seconds: number) {
  const [progress, seek] = useState(1);
  const [playing, play] = useState(false);
  const position = useRef(1);
  function scrub(value: number) {
    play(false);
    position.current = value;
    seek(value);
  }
  useEffect(() => {
    if (!playing) {
      return;
    }
    const start =
      performance.now() -
      (position.current === 1 ? 0 : position.current) * seconds * 1000;
    let frame = 0;
    function tick() {
      const next = Math.min(1, (performance.now() - start) / (seconds * 1000));
      position.current = next;
      seek(next);
      if (next === 1) {
        play(false);
      } else {
        frame = requestAnimationFrame(tick);
      }
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing, seconds]);
  return { progress, playing, scrub, toggle: () => play(!playing) };
}

export function Studio({
  repos,
  theme,
}: {
  repos: RepoChartData[];
  theme: ChartTheme;
}) {
  const effect = useChartEffectsEnabled() ? getChartEffect(theme.id) : null;
  const [options, setOptions] = useQueryStates(studioParams);
  const [width, resize] = useState(960);
  const [anchor, drag] = useState<number | null>(null);
  const [hover, inspect] = useState<number | null>(null);
  const [insights, show] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  // The new workspace exposes a dedicated row above the plot. Standalone
  // charts and the earlier workspace keep controls below the artwork.
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setSlot(
      host.current
        ?.closest("#compare")
        ?.querySelector<HTMLElement>('[data-slot="chart-options"]') ?? null
    );
  }, []);
  const playback = usePlayback(Number(options.duration));
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize(Math.max(260, Math.floor(entry.contentRect.width)))
    );
    if (host.current) {
      observer.observe(host.current);
    }
    return () => observer.disconnect();
  }, []);
  const model = useMemo(() => {
    const { top, narrow } = layout(width, 0, repos.length);
    return buildModel(repos, theme, options, width, top + (narrow ? 266 : 360));
  }, [width, repos, theme, options]);
  const { start, end, lines, box, label } = model;
  const progress = playback.progress;
  const time = start + (end - start) * progress;
  const colors = lines.map((l) => l.color);
  const description = [
    label(time),
    ...lines.map(
      (l) => `${l.name} ${l.value(time).toLocaleString("en-US")} stars`
    ),
  ].join(", ");
  function pointer(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const y = event.clientY - bounds.top;
    const x = event.clientX - bounds.left;
    if (
      anchor === null &&
      (y < box.top - 10 || y > box.bottom || x < box.left || x > box.right)
    ) {
      return null;
    }
    return Math.max(0, Math.min(1, (x - box.left) / (box.right - box.left)));
  }
  const panel = (
    <Panel
      {...playback}
      colors={colors}
      description={description}
      options={options}
      repos={repos}
      set={(value) => {
        playback.scrub(1);
        setOptions(value);
      }}
      theme={theme}
    />
  );
  const inspecting = hover !== null && progress === 1 && !playback.playing;
  return (
    <>
      <div
        className="relative touch-pan-y select-none"
        data-studio-artwork=""
        onPointerCancel={() => {
          drag(null);
          inspect(null);
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) {
            return;
          }
          const t = pointer(event);
          if (t === null) {
            return;
          }
          event.currentTarget.setPointerCapture(event.pointerId);
          playback.scrub(1);
          drag(t);
          inspect(t);
        }}
        onPointerLeave={() => inspect(null)}
        onPointerMove={(event) => {
          if (anchor !== null || event.pointerType !== "touch") {
            inspect(pointer(event));
          }
        }}
        onPointerUp={(event) => {
          if (anchor === null) {
            return;
          }
          const t = pointer(event) ?? anchor;
          const [a, b] = options.zoom;
          const at = (p: number) => Math.round(a + (b - a) * p);
          const low = at(Math.min(anchor, t));
          const high = at(Math.max(anchor, t));
          if (high > low && Math.abs(t - anchor) > 0.025) {
            setOptions({ zoom: [low, high] });
            inspect(null);
          }
          drag(null);
        }}
        ref={host}
      >
        <Artwork
          inspect={inspecting}
          model={model}
          progress={inspecting ? hover : progress}
        />
        {effect && (
          <ShaderEffectBoundary key={theme.id}>
            <StudioReveal
              config={effect}
              model={model}
              playing={playback.playing}
              progress={progress}
            />
          </ShaderEffectBoundary>
        )}
        {anchor !== null && hover !== null && (
          <div
            className="pointer-events-none absolute border-x"
            style={{
              background: theme.tooltipText,
              opacity: 0.17,
              borderColor: theme.tooltipText,
              top: box.top,
              height: box.bottom - box.top,
              left: box.left + Math.min(anchor, hover) * (box.right - box.left),
              width: Math.abs(anchor - hover) * (box.right - box.left),
            }}
          />
        )}
      </div>
      {slot
        ? createPortal(
            <div className="col-span-full min-w-0 overflow-hidden rounded-xl">
              {panel}
            </div>,
            slot
          )
        : panel}
      {repos.length > 1 && (
        <div
          className="border-t px-5 py-3"
          data-export-exclude=""
          style={{ background: theme.background, color: theme.tooltipText }}
        >
          <button
            aria-expanded={insights}
            className="text-xs underline-offset-4 hover:underline"
            onClick={() => show(!insights)}
            type="button"
          >
            {insights ? "Hide" : "Show"} 30-day insights
          </button>
          {insights && (
            <Insights repos={repos} theme={{ ...theme, lineColors: colors }} />
          )}
        </div>
      )}
    </>
  );
}
