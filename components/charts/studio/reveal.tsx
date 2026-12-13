import { useEffect, useRef } from "react";
import type { ChartEffectConfig } from "@/lib/chart-effects";
import { resolveFx } from "../shader-reveal/effect-params";
import {
  currentDpr,
  easeOutCubic,
  resolvePalette,
  SHADER_REVEAL_DEFAULTS,
} from "../shader-reveal/light";
import {
  createShaderRevealRenderer,
  type ShaderRevealRenderer,
} from "../shader-reveal/shader-reveal-gl";
import type { Model } from "./model";

// Use the studio's plotted paths verbatim. Unlike a common time-series
// table these can have independent launch offsets and sampling intervals.
function uploadMask(
  renderer: ShaderRevealRenderer,
  model: Model,
  config: ChartEffectConfig,
  dpr: number
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(model.width * dpr);
  canvas.height = Math.round(model.height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, model.width, model.height);
  ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "lighter";
  const paths = model.lines
    .filter((s) => s.path)
    .map((s) => ({
      stroke: new Path2D(s.path || ""),
      area: new Path2D(s.fill),
      color: s.color,
    }));
  // Bklit reads the line, glow and area from red, green and blue.
  const fill = config.fill !== false && model.options.style !== "line";
  for (const { stroke, area } of paths) {
    if (fill) {
      ctx.fillStyle = "#0000ff";
      ctx.fill(area);
    }
    ctx.strokeStyle = "#00ff00";
    ctx.filter = "blur(6px)";
    ctx.lineWidth = 9;
    ctx.stroke(stroke);
    ctx.filter = "none";
    ctx.strokeStyle = "#ff0000";
    ctx.lineWidth = 3;
    ctx.stroke(stroke);
  }
  renderer.setMask(canvas);
  if (config.palette === "series") {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = model.lines[0].color;
    ctx.fillRect(0, 0, model.width, model.height);
    for (const { area, color } of paths) {
      if (fill) {
        ctx.fillStyle = color;
        ctx.fill(area);
      }
    }
    for (const { stroke, color } of paths) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 24;
      ctx.stroke(stroke);
    }
    renderer.setColorMap(canvas);
  }
}

const INTRO_MS = 1300;
export default function StudioReveal({
  model,
  config,
  playing,
  progress,
}: {
  model: Model;
  config: ChartEffectConfig;
  playing: boolean;
  progress: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ShaderRevealRenderer | null>(null);
  const draw = useRef<(fraction: number, settle: number) => void>(
    () => undefined
  );
  const intro = useRef(0);
  const dpr = currentDpr();
  useEffect(() => {
    if (!canvas.current) {
      return;
    }
    const gl = createShaderRevealRenderer(canvas.current);
    renderer.current = gl;
    return () => {
      gl?.dispose();
      renderer.current = null;
    };
  }, []);
  useEffect(() => {
    const gl = renderer.current;
    if (!gl) {
      return;
    }
    const { width, height, box } = model;
    const light = { ...SHADER_REVEAL_DEFAULTS, ...config };
    const palette = resolvePalette(
      config.palette,
      model.lines[0].color,
      canvas.current
    );
    const fx = resolveFx(config.effect);
    uploadMask(gl, model, config, dpr);
    draw.current = (fraction, settle) => {
      const plotWidth = box.right - box.left;
      gl.render({
        ...light,
        driver: "sweep",
        front: plotWidth * fraction,
        plotX: box.left,
        plotY: box.top,
        plotWidth,
        plotHeight: box.bottom - box.top,
        canvasWidth: width,
        canvasHeight: height,
        dpr,
        time: performance.now() / 1000,
        settle,
        fx,
        maskRect: [0, 0, width, height],
        hover: [0, 0, 0],
        capture: false,
        sceneRect: [0, 0, width, height],
        keep: [],
        seriesPalette: config.palette === "series",
        palette,
      });
    };
  }, [model, config, dpr]);
  useEffect(() => {
    if (!playing) {
      renderer.current?.clear();
    }
  }, [playing]);
  // Mounted once per theme. The intro uses a short sweep; subsequent replays
  // follow the actual playhead, including pauses and manual seeks.
  useEffect(() => {
    const gl = renderer.current;
    if (!gl) {
      return;
    }
    const start = performance.now();

    function tick(now: number) {
      const elapsed = Math.max(0, now - start);
      const settle = Math.max(
        0,
        (elapsed - INTRO_MS) / SHADER_REVEAL_DEFAULTS.linger
      );
      if (settle >= 1) {
        gl?.clear();
        return;
      }
      draw.current(Math.min(1, elapsed / INTRO_MS), easeOutCubic(settle));
      intro.current = requestAnimationFrame(tick);
    }
    intro.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(intro.current);
  }, []);
  useEffect(() => {
    if (!playing && progress === 1) {
      return;
    }
    cancelAnimationFrame(intro.current);
    if (playing) {
      draw.current(progress, 0);
    } else {
      renderer.current?.clear();
    }
  }, [playing, progress]);
  return (
    <canvas
      className="pointer-events-none absolute inset-0 size-full"
      data-slot="chart-shader-reveal"
      height={Math.round(model.height * dpr)}
      inert
      ref={canvas}
      style={{
        mixBlendMode: config.blend,
        // Keep the glow near the playhead without leaking future history.
        clipPath: playing
          ? `inset(0 ${model.width - model.x(model.start + progress * (model.end - model.start)) - 8}px 0 0)`
          : undefined,
      }}
      width={Math.round(model.width * dpr)}
    />
  );
}
