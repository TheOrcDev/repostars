"use client";

import { ChevronDown, Palette } from "lucide-react";
import dynamic from "next/dynamic";
import { type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { preloadChartEffects } from "@/components/charts/star-chart-effect";
import { RepoChips } from "@/components/repo-chips";
import { RepoSearch } from "@/components/repo-search";
import { ThemePicker } from "@/components/theme-picker";
import { useRepos } from "@/hooks/use-repos";
import { ChartSkeleton } from "./chart-skeleton";
import { Comparison } from "./comparison";
import type { ExampleData } from "./example";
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

  const [themesOpen, setThemesOpen] = useState(false);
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
    const fallback = (
      <div className="preview preview-loading" role="status">
        Loading comparison…
      </div>
    );
    return (
      <div className="landing">
        {header}
        <main>
          <Hero error={error} loading={loading} onAdd={addRepo} />
          <Suspense fallback={fallback}>
            {themeReady && example ? (
              <Comparison
                example={example}
                onThemeChange={setThemeId}
                theme={theme}
              />
            ) : (
              fallback
            )}
          </Suspense>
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
                  <button
                    aria-expanded={themesOpen}
                    aria-label={`Chart theme: ${theme.name}`}
                    className="group flex items-center gap-2 rounded-xl border px-3 font-medium text-sm"
                    onClick={() => setThemesOpen((open) => !open)}
                    type="button"
                  >
                    <Palette aria-hidden size={17} />
                    <span className="hidden sm:inline">Theme</span>
                    <span className="text-muted-foreground">{theme.name}</span>
                    <ChevronDown
                      aria-hidden
                      className="transition-transform group-aria-expanded:rotate-180"
                      size={14}
                    />
                  </button>
                  {themesOpen && (
                    <ThemePicker
                      className="col-span-full row-start-2"
                      current={theme.id}
                      onChange={setThemeId}
                    />
                  )}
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
