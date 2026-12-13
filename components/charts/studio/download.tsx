import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { exportFilename } from "@/lib/og/export-filename";

import type { ChartTheme } from "@/lib/themes";
import type { RepoChartData } from "../star-history-data";
import { Artwork, chartFont, growth } from "./artwork";
import { buildModel, type Model } from "./model";
import {
  type ExportFormat,
  type Options,
  recordingType,
  sizes,
  type VideoFormat,
} from "./options";

function render(model: Model) {
  const host = document.createElement("div");
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<Artwork model={model} standalone />));
    return host.querySelector("svg")?.cloneNode(true) as SVGSVGElement;
  } finally {
    root.unmount();
  }
}
function svgBlob(svg: SVGSVGElement) {
  return new Blob([new XMLSerializer().serializeToString(svg)], {
    type: "image/svg+xml;charset=utf-8",
  });
}
async function raster(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
const numbers = new Intl.NumberFormat("en-US");
function animate(
  ctx: CanvasRenderingContext2D,
  model: Model,
  base: HTMLImageElement,
  full: HTMLImageElement,
  progress: number
) {
  const { start, end, x, y, lines, box, width, height, theme, label } = model;
  ctx.drawImage(base, 0, 0, width, height);
  const time = start + (end - start) * progress;
  const cursor = x(time);
  if (progress >= 1) {
    ctx.drawImage(full, 0, 0, width, height);
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, box.top - 37, cursor, height);
  ctx.clip();
  ctx.drawImage(full, 0, 0, width, height);
  ctx.restore();
  // Redraw the live counters the base frame dropped, matching the legend's
  // SVG text (the SVG's Geist falls back to Arial inside an image too).
  const face = chartFont(theme, true);
  ctx.fillStyle = theme.tooltipText;
  ctx.textAlign = "right";
  ctx.globalAlpha = 0.76;
  ctx.font = `600 11px ${face}`;
  ctx.fillText(`${label(start)}  —  ${label(time)}`, width - box.pad, 25);
  ctx.textAlign = "left";
  for (const [i, s] of lines.entries()) {
    const cell = (width - 2 * box.pad) / box.columns;
    const left = box.pad + cell * (i % box.columns);
    const top = 52 + Math.floor(i / box.columns) * box.row;
    ctx.fillStyle = theme.tooltipText;
    ctx.globalAlpha = 1;
    ctx.font = `650 27px ${face}`;
    ctx.fillText(
      s.data.length && time < s.first ? "—" : numbers.format(s.value(time)),
      left,
      top + 31
    );
    ctx.fillStyle = model.look.labelColor;
    ctx.font = `11px ${face}`;
    ctx.fillText(growth(model, i, time), left, top + 51);
    ctx.globalAlpha = 1;
    if (time < s.from || !s.path) {
      continue;
    }
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(x(Math.min(s.to, time)), y(s.value(time)), 5, 0, 2 * Math.PI);
    ctx.fill();
  }
}

async function movie(
  ctx: CanvasRenderingContext2D,
  model: Model,
  svg: SVGSVGElement,
  full: HTMLImageElement,
  format: VideoFormat
) {
  const mimeType = recordingType(
    (type) => MediaRecorder.isTypeSupported(type),
    format
  );
  if (!mimeType) {
    throw new Error("Video format unavailable");
  }
  svg.querySelector("[data-traces]")?.remove();
  svg.querySelector("[data-markers]")?.remove();
  for (const node of svg.querySelectorAll("[data-counter]")) {
    node.remove();
  }
  const base = await raster(svgBlob(svg));
  const stream = ctx.canvas.captureStream(30);
  try {
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 6_000_000,
    });
    const chunks: Blob[] = [];
    const duration = Number(model.options.duration) * 1000;
    const blob = await new Promise<Blob>((resolve, reject) => {
      let frame = 0;
      function stop() {
        cancelAnimationFrame(frame);
        document.removeEventListener("visibilitychange", visibility);
        if (recorder.state !== "inactive") {
          recorder.stop();
        }
      }
      function visibility() {
        if (document.hidden) {
          reject(new Error("Recording interrupted"));
          stop();
        }
      }
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onerror = () => {
        reject(new Error("Recording failed"));
        stop();
      };
      recorder.onstop = () =>
        resolve(new Blob(chunks, { type: `video/${format}` }));
      recorder.start();
      document.addEventListener("visibilitychange", visibility);
      const start = performance.now();
      function draw() {
        const elapsed = performance.now() - start;
        animate(
          ctx,
          model,
          base,
          full,
          Math.min(1, elapsed / (duration - 750))
        );
        if (elapsed >= duration) {
          stop();
        } else {
          frame = requestAnimationFrame(draw);
        }
      }
      draw();
    });
    if (format === "mp4") {
      return blob;
    }
    // MediaRecorder produces a live WebM stream without a Segment duration.
    const { fixWebmDuration } = await import("@fix-webm-duration/fix");
    return await fixWebmDuration(blob, duration, { logger: false });
  } finally {
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }
}

async function encode(model: Model, format: ExportFormat) {
  const svg = render(model);
  svg.setAttribute("width", String(sizes[model.options.ratio][0]));
  svg.setAttribute("height", String(sizes[model.options.ratio][1]));
  const blob = svgBlob(svg);
  if (format === "svg") {
    return blob;
  }
  const canvas = document.createElement("canvas");
  const [width, height] = sizes[model.options.ratio];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas unavailable");
  }
  const full = await raster(blob);
  ctx.scale(width / model.width, height / model.height);
  if (format === "webm" || format === "mp4") {
    return movie(ctx, model, svg, full, format);
  }
  ctx.drawImage(full, 0, 0, model.width, model.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((result) =>
      result ? resolve(result) : reject(new Error("PNG unavailable"))
    )
  );
}
export async function exportChart(
  repos: RepoChartData[],
  theme: ChartTheme,
  options: Options,
  format: ExportFormat
) {
  const [w, h] = sizes[options.ratio];
  const width = options.ratio === "16:9" ? 960 : 720;
  const model = buildModel(repos, theme, options, width, (width * h) / w);
  const blob = await encode(model, format);
  const filename = `${exportFilename(repos.map((r) => r.name)).slice(0, -4)}.${format}`;
  return new File([blob], filename, { type: blob.type.split(";")[0] });
}
