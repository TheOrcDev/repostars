"use client";

import {
  CodeSimple,
  DownloadSimple,
  LinkSimple,
  XLogo,
} from "@phosphor-icons/react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { exportFilename } from "@/lib/og/export-filename";
import { readmeEmbedCode } from "@/lib/readme-embed";
import { saveChartFile } from "@/lib/save-chart-file";
import type { ChartTheme } from "@/lib/themes";

interface HeaderShareActionsProps {
  chartRef: React.RefObject<HTMLDivElement | null>;
  repoNames: string[];
  theme: ChartTheme;
}

/** Landing-page desktop content width (`max-w-5xl`). */
const DESKTOP_EXPORT_WIDTH = 1024;

// Slack added to each label so a wider fallback face still fits its frozen box.
const LABEL_EXPORT_SLACK_PX = 32;

function nextPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

/** The chart counts as re-laid-out after this long without DOM changes. */
const RESIZE_QUIET_MS = 150;
/** Longest wait for a widened chart to settle before snapshotting anyway. */
const RESIZE_TIMEOUT_MS = 1500;

/**
 * Charts re-measure their parent through a debounced observer and then
 * re-render (the SVG box grows at once, its plot only later), so a couple of
 * frames is not enough. Wait until the chart's DOM has stopped changing.
 */
function waitForChartLayout(node: HTMLElement) {
  return new Promise<void>((resolve) => {
    let quiet = 0;
    let cap = 0;
    const finish = () => {
      observer.disconnect();
      clearTimeout(quiet);
      clearTimeout(cap);
      resolve();
    };
    const observer = new MutationObserver(() => {
      clearTimeout(quiet);
      quiet = window.setTimeout(finish, RESIZE_QUIET_MS);
    });
    observer.observe(node, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    quiet = window.setTimeout(finish, RESIZE_QUIET_MS);
    cap = window.setTimeout(finish, RESIZE_TIMEOUT_MS);
  });
}

/**
 * html-to-image clones the chart with every element's width frozen at its live
 * value, then rasterises that clone without the page's web fonts. The fallback
 * face is wider, so labels that fit on screen lose characters to their
 * ellipsis. Widening the labels before the snapshot keeps them intact; the
 * returned callback puts the live DOM back.
 */
function relaxLabelClipping(root: HTMLElement) {
  const labels = Array.from(
    root.querySelectorAll<HTMLElement>("[data-legend-label]")
  );
  const previous = labels.map((label) => label.getAttribute("style"));

  for (const label of labels) {
    const width = label.getBoundingClientRect().width;
    label.style.textOverflow = "clip";
    label.style.width = `${Math.ceil(width) + LABEL_EXPORT_SLACK_PX}px`;
  }

  return () => {
    for (const [index, label] of labels.entries()) {
      const style = previous[index];
      if (style === null) {
        label.removeAttribute("style");
      } else {
        label.setAttribute("style", style);
      }
    }
  };
}

/**
 * Snapshot the chart at the desktop landing-page width even on a phone, so
 * Download PNG always matches the desktop chart rather than a narrow viewport.
 */
async function withDesktopChartLayout<T>(
  node: HTMLElement,
  run: () => Promise<T>
): Promise<T> {
  if (node.getBoundingClientRect().width >= DESKTOP_EXPORT_WIDTH) {
    return run();
  }

  const targets = [node, node.parentElement].filter(
    (element): element is HTMLElement => element instanceof HTMLElement
  );
  const previous = targets.map((element) => ({
    element,
    minWidth: element.style.minWidth,
    overflow: element.style.overflow,
    width: element.style.width,
  }));

  for (const element of targets) {
    element.style.minWidth = `${DESKTOP_EXPORT_WIDTH}px`;
    element.style.overflow = "visible";
    element.style.width = `${DESKTOP_EXPORT_WIDTH}px`;
  }
  await nextPaint();
  await waitForChartLayout(node);

  try {
    return await run();
  } finally {
    for (const entry of previous) {
      entry.element.style.minWidth = entry.minWidth;
      entry.element.style.overflow = entry.overflow;
      entry.element.style.width = entry.width;
    }
  }
}

async function dataUrlToBlob(dataUrl: string) {
  const response = await fetch(dataUrl);
  return response.blob();
}

function useShareActions({
  chartRef,
  repoNames,
  theme,
}: HeaderShareActionsProps) {
  const [exporting, setExporting] = useState(false);

  const exportPng = useCallback(async () => {
    const chart = chartRef.current;
    if (!chart || repoNames.length === 0 || exporting) {
      return;
    }
    setExporting(true);
    try {
      const { toPng } = await import("html-to-image");
      const saved = await withDesktopChartLayout(chart, async () => {
        const restoreLabels = relaxLabelClipping(chart);
        try {
          const dataUrl = await toPng(chart, {
            backgroundColor: theme.background,
            // Optional insights and their toggle never belong in the image,
            // nor does the live shader effect's WebGL canvas.
            filter: (node) =>
              !(
                node instanceof HTMLElement &&
                ("exportExclude" in node.dataset ||
                  node.dataset.slot === "chart-shader-reveal")
              ),
            pixelRatio: 2,
            skipFonts: true,
          });
          return saveChartFile(
            new File(
              [await dataUrlToBlob(dataUrl)],
              exportFilename(repoNames),
              { type: "image/png" }
            )
          );
        } finally {
          restoreLabels();
        }
      });
      if (saved) {
        toast.success("Chart exported as PNG");
      }
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? `Couldn’t export the chart: ${error.message}`
          : "Couldn’t export the chart"
      );
    } finally {
      setExporting(false);
    }
  }, [chartRef, exporting, repoNames, theme.background]);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Chart URL copied");
    } catch {
      toast.error("Couldn’t copy the chart URL");
    }
  }, []);

  const copyEmbed = useCallback(async () => {
    const embedCode = readmeEmbedCode(repoNames, theme.id || "dark");
    if (!embedCode) {
      return;
    }
    try {
      await navigator.clipboard.writeText(embedCode);
      toast.success("README embed copied");
    } catch {
      toast.error("Couldn’t copy the README embed");
    }
  }, [repoNames, theme.id]);

  const shareOnX = useCallback(() => {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent("Compare GitHub stars with RepoStars");
    window.open(
      `https://x.com/intent/tweet?text=${text}&url=${url}`,
      "_blank",
      "noopener,noreferrer"
    );
  }, []);

  return { copyEmbed, copyLink, exportPng, exporting, shareOnX };
}

interface ShareActionsProps {
  exporting: boolean;
  onCopyEmbed: () => void;
  onCopyLink: () => void;
  onExportPng?: () => void;
  onShareOnX: () => void;
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 animate-spin rounded-full border-2 border-current/30 border-t-current"
    />
  );
}

function ShareActions({
  exporting,
  onCopyEmbed,
  onCopyLink,
  onExportPng,
  onShareOnX,
}: ShareActionsProps) {
  const shareActions = [
    {
      busy: exporting,
      icon: DownloadSimple,
      key: "png",
      label: "PNG",
      onClick: onExportPng,
      srLabel: "Export chart as PNG",
    },
    {
      busy: false,
      icon: LinkSimple,
      key: "link",
      label: "Copy URL",
      onClick: onCopyLink,
      srLabel: "Copy chart URL",
    },
    {
      busy: false,
      icon: CodeSimple,
      key: "embed",
      label: "Embed",
      onClick: onCopyEmbed,
      srLabel: "Copy README embed code",
    },
    {
      busy: false,
      icon: XLogo,
      key: "x",
      label: "Share X",
      onClick: onShareOnX,
      srLabel: "Share chart on X",
    },
  ] as const;

  return (
    <div className="flex shrink-0 items-center gap-2">
      <TooltipProvider>
        {shareActions
          .filter((action) => action.onClick)
          .map(({ busy, icon: Icon, key, label, onClick, srLabel }) => (
            <Tooltip key={key}>
              <TooltipTrigger asChild>
                <Button
                  aria-busy={busy}
                  aria-label={srLabel}
                  className="min-w-0 gap-2 border-border/70 bg-background/90 sm:min-w-[7.25rem]"
                  disabled={busy}
                  onClick={onClick}
                  size="sm"
                  variant="outline"
                >
                  {busy ? (
                    <Spinner />
                  ) : (
                    <Icon data-icon="inline-start" size={16} weight="bold" />
                  )}
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sr-only sm:hidden">{srLabel}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent
                className="sm:hidden"
                side="bottom"
                sideOffset={8}
              >
                {label}
              </TooltipContent>
            </Tooltip>
          ))}
      </TooltipProvider>
    </div>
  );
}

export function HeaderShareActions({
  chartRef,
  repoNames,
  theme,
}: HeaderShareActionsProps) {
  const { copyEmbed, copyLink, exportPng, exporting, shareOnX } =
    useShareActions({ chartRef, repoNames, theme });

  return (
    <ShareActions
      exporting={exporting}
      onCopyEmbed={copyEmbed}
      onCopyLink={copyLink}
      onExportPng={theme.id === "8bit" ? exportPng : undefined}
      onShareOnX={shareOnX}
    />
  );
}
