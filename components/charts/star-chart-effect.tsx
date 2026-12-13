"use client";

import {
  Component,
  lazy,
  memo,
  type ReactNode,
  Suspense,
  useSyncExternalStore,
} from "react";
import { type ChartEffectConfig, getChartEffect } from "@/lib/chart-effects";

/**
 * Live-chart shader effect for a RepoStars theme (see `lib/chart-effects.ts`).
 *
 * The WebGL code (~150 KB of source) is only fetched on devices that can run
 * it: WebGL2, no `prefers-reduced-motion`, no Save-Data, and not a low-memory
 * or low-core device. Everywhere else, and on the server, this renders
 * nothing and the chart looks exactly as before.
 */

const MIN_DEVICE_MEMORY_GB = 4;
const MIN_CPU_CORES = 4;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

type NavigatorHints = Navigator & {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
};

let deviceSupport: boolean | null = null;

/** Static device checks, run once per page (they create a WebGL context). */
function detectDeviceSupport(): boolean {
  if (deviceSupport !== null) {
    return deviceSupport;
  }
  deviceSupport = false;
  if (typeof window === "undefined" || typeof document === "undefined") {
    return deviceSupport;
  }
  const nav = navigator as NavigatorHints;
  const lowMemory =
    typeof nav.deviceMemory === "number" &&
    nav.deviceMemory < MIN_DEVICE_MEMORY_GB;
  const fewCores =
    typeof nav.hardwareConcurrency === "number" &&
    nav.hardwareConcurrency > 0 &&
    nav.hardwareConcurrency < MIN_CPU_CORES;
  if (nav.connection?.saveData || lowMemory || fewCores) {
    return deviceSupport;
  }
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      deviceSupport = true;
    }
  } catch {
    deviceSupport = false;
  }
  return deviceSupport;
}

function prefersReducedMotion() {
  return window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function canRunEffects() {
  return detectDeviceSupport() && !prefersReducedMotion();
}

const noSupportOnServer = () => false;

/** True once on the client when this device should run the shader. */
export function useChartEffectsEnabled(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    canRunEffects,
    noSupportOnServer
  );
}

const loadShaderReveal = () => import("./shader-reveal/chart-shader-reveal");

const ChartShaderReveal = lazy(async () => {
  const mod = await loadShaderReveal();
  return { default: mod.ChartShaderReveal };
});

/**
 * Start fetching the shader chunk early (e.g. while the page hydrates), so it
 * is usually in place before the chart's first reveal. No-op where the
 * effect would not run.
 */
export function preloadChartEffects() {
  if (typeof window !== "undefined" && canRunEffects()) {
    loadShaderReveal().catch(() => undefined);
  }
}

/**
 * Isolates chunk-load or shader errors so a failed optional effect never
 * trips `app/error.tsx` and replaces the live chart.
 */
export class ShaderEffectBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return null;
    }
    return this.props.children;
  }
}

function ShaderEffect({ config }: { config: ChartEffectConfig }) {
  return (
    <ShaderEffectBoundary>
      <Suspense fallback={null}>
        <ChartShaderReveal
          blend={config.blend}
          effect={config.effect}
          fill={config.fill}
          halftone={config.halftone}
          intensity={config.intensity}
          // Overlay only: never rasterise the chart into the canvas, so text
          // and lines stay vector-sharp (and readable on Terminal / 8-Bit).
          mode="overlay"
          palette={config.palette}
          wash={config.wash}
        />
      </Suspense>
    </ShaderEffectBoundary>
  );
}

/**
 * Drop in as a chart child (`<AreaChart>…<StarChartEffect themeId=… /></AreaChart>`).
 * Memoized so `TimeSeriesChartCore`'s hover re-renders skip re-rendering the
 * shader overlay on every pointer move.
 */
export const StarChartEffect = memo(function StarChartEffect({
  themeId,
}: {
  themeId: string;
}) {
  const enabled = useChartEffectsEnabled();
  const config = getChartEffect(themeId);
  if (!(enabled && config)) {
    return null;
  }
  return <ShaderEffect config={config} />;
});
