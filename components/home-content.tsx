"use client";

import { Palette } from "lucide-react";
import dynamic from "next/dynamic";
import { useQueryStates } from "nuqs";
import { type ReactNode, useEffect, useRef } from "react";
import { preloadChartEffects } from "@/components/charts/star-chart-effect";
import { studioParams } from "@/components/charts/studio/options";
import { RepoChips } from "@/components/repo-chips";
import { RepoSearch } from "@/components/repo-search";
import { ThemePicker } from "@/components/theme-picker";
import { useRepos } from "@/hooks/use-repos";
import type { ExampleData } from "@/lib/example-series";
import { ChartSkeleton } from "./chart-skeleton";
import { Comparison } from "./comparison";
import { Hero } from "./hero";
import { Landscape } from "./landscape";

const ChartSection = dynamic(
  () => import("./chart-section").then((m) => m.ChartSection),
  { loading: ChartSkeleton }
);
const HeaderShareActions = dynamic(() =>
  import("./export-bar").then((m) => m.HeaderShareActions)
);

export function HomeContent({
  example,
  header,
  footer,
}: {
  example: ExampleData | null;
  header: ReactNode;
  footer: ReactNode;
}) {
  const {
    restoring,
    repos,
    loading,
    error,
    themeReady,
    theme,
    setThemeId,
    addRepo,
    removeRepo,
  } = useRepos();

  // A studio palette or per-repo colour replaces a theme's line colours.
  // Picking a theme asks for that theme's look, so it clears both.
  const [, setStudioColors] = useQueryStates({
    colors: studioParams.colors,
    palette: studioParams.palette,
  });
  const pickTheme = (id: string) => {
    setThemeId(id);
    setStudioColors({ colors: null, palette: null });
  };
  const chartRef = useRef<HTMLDivElement>(null);
  const hasRepos = repos.length > 0;

  // Fetch the shader effect chunk while the page settles, so it is ready for
  // the chart's first reveal (only on devices that will run it).
  useEffect(() => {
    if (hasRepos || restoring || loading) {
      preloadChartEffects();
    }
  }, [hasRepos, restoring, loading]);

  if (!(hasRepos || restoring)) {
    return (
      <div className="landing">
        {header}
        <main>
          <Hero error={error} loading={loading} onAdd={addRepo} />
          {example ? (
            <Comparison
              example={example}
              onThemeChange={setThemeId}
              theme={theme}
              themeKnown={themeReady}
            />
          ) : (
            <div className="preview preview-loading" role="status">
              Loading comparison…
            </div>
          )}
        </main>
        {footer}
      </div>
    );
  }

  const repoNames = repos.map((repo) => repo.info.fullName);
  return (
    <div className="landing workspace">
      {header}
      <main>
        <Landscape />
        <section className="mx-auto max-w-[1104px]" id="compare">
          <div className="workspace-heading">
            <h1>
              Star <em>history</em>
            </h1>
            <span
              aria-live="polite"
              className="text-sm text-white/85 tabular-nums"
            >
              {restoring ? "Loading…" : `${repos.length} / 5 repos`}
            </span>
            <div className="lookup">
              {repos.length >= 5 ? (
                <p
                  className="text-shadow-md text-sm text-white min-[801px]:text-right"
                  role="status"
                >
                  Remove a repository to compare another.
                </p>
              ) : (
                <RepoSearch
                  loading={loading || restoring}
                  onAdd={addRepo}
                  repoCount={repos.length}
                />
              )}
              {error && (
                <p
                  className="mt-2 break-words text-destructive text-sm"
                  role="alert"
                >
                  {error}
                </p>
              )}
            </div>
          </div>
          <RepoChips
            disabled={loading || restoring}
            onRemove={removeRepo}
            repos={repoNames}
            themeId={theme.id}
          />
          <div className="preview">
            {hasRepos ? (
              <>
                {/* Chart studio mounts here, outside the export surface. */}
                <div data-slot="chart-options">
                  <p className="flex items-center gap-2 px-1 font-medium text-sm">
                    <Palette aria-hidden size={17} />
                    <span>Theme</span>
                    <span className="text-muted-foreground">{theme.name}</span>
                  </p>
                  <div className="col-span-full row-start-2">
                    <ThemePicker current={theme.id} onChange={pickTheme} />
                  </div>
                  <div className="workspace-share">
                    <HeaderShareActions
                      chartRef={chartRef}
                      repoNames={repoNames}
                      theme={theme}
                    />
                  </div>
                </div>
                <div className="overflow-hidden rounded-2xl shadow-sm sm:rounded-[21px]">
                  <ChartSection
                    ref={chartRef}
                    repos={repos}
                    theme={theme}
                    themeId={theme.id}
                  />
                </div>
              </>
            ) : (
              <ChartSkeleton />
            )}
          </div>
        </section>
      </main>
      {footer}
    </div>
  );
}
