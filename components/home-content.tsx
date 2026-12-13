"use client";

import dynamic from "next/dynamic";
import { type ReactNode, Suspense, useEffect, useRef } from "react";

import { preloadChartEffects } from "@/components/charts/star-chart-effect";
import { RepoChips } from "@/components/repo-chips";
import { RepoSearch } from "@/components/repo-search";
import { ThemePicker } from "@/components/theme-picker";
import { useRepos } from "@/hooks/use-repos";
import { Comparison } from "./comparison";
import type { ExampleData } from "./example";
import { Hero } from "./hero";

const ChartSection = dynamic(() =>
  import("./chart-section").then((m) => m.ChartSection)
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

  return (
    <>
      {header}
      <main>
        <section
          className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14"
          id="compare"
        >
          <h1 className="mb-10 text-center font-semibold text-3xl tracking-tight sm:text-4xl">
            Compare GitHub star history
          </h1>
          <div>
            <div className="mb-4 flex items-end justify-between gap-3">
              <p className="text-muted-foreground text-sm">
                Add a repo by owner/name or paste a GitHub URL.
              </p>
              <span className="shrink-0 rounded-full border px-2.5 py-1 font-medium text-muted-foreground text-xs tabular-nums">
                {repos.length}/5
              </span>
            </div>

            <div className="flex flex-col gap-6">
              {/* Search */}
              <div>
                <RepoSearch
                  loading={loading || restoring}
                  onAdd={addRepo}
                  repoCount={repos.length}
                />
                {error && (
                  <p className="mt-2 text-destructive text-sm">{error}</p>
                )}
              </div>

              {/* Control bar: chips + share actions */}
              {hasRepos && (
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <RepoChips
                      disabled={loading || restoring}
                      onRemove={removeRepo}
                      repos={repos.map((r) => ({
                        name: r.info.fullName,
                        stars: r.info.stars,
                      }))}
                      themeId={theme.id}
                    />
                  </div>
                  <div className="w-full lg:w-auto lg:min-w-fit">
                    <HeaderShareActions
                      chartRef={chartRef}
                      repoNames={repos.map((r) => r.info.fullName)}
                      theme={theme}
                    />
                  </div>
                </div>
              )}

              {hasRepos && (
                <ThemePicker current={theme.id} onChange={setThemeId} />
              )}

              {hasRepos ? (
                <div className="overflow-hidden rounded-xl border shadow-sm">
                  <ChartSection
                    ref={chartRef}
                    repos={repos}
                    theme={theme}
                    themeId={theme.id}
                  />
                </div>
              ) : (
                <p className="py-24 text-center" role="status">
                  Fetching star history…
                </p>
              )}
            </div>
          </div>
        </section>
      </main>
      {footer}
    </>
  );
}
