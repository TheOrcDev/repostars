"use client";

import { useTheme } from "next-themes";
import { parseAsString, useQueryStates } from "nuqs";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { RepoInfo, StarDataPoint } from "@/lib/github";
import { themes } from "@/lib/themes";

export interface LoadedRepo {
  estimated: boolean;
  history: StarDataPoint[];
  info: RepoInfo;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
// Bumped when the server-side history shape changes so stale curves cached in
// localStorage are replaced. v9: repos in their first week use an hourly path.
const CLIENT_CACHE_VERSION = "v9";

function cacheKey(fullName: string) {
  return `repostars:repo:${CLIENT_CACHE_VERSION}:${fullName.toLowerCase()}`;
}

function repoApiUrl(owner: string, repo: string) {
  return `/api/stars/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}?v=${CLIENT_CACHE_VERSION}`;
}

function readCachedRepo(fullName: string): LoadedRepo | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = localStorage.getItem(cacheKey(fullName));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as { ts: number; data: LoadedRepo };
    if (!parsed?.ts || Date.now() - parsed.ts > CACHE_TTL_MS) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedRepo(repo: LoadedRepo) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    localStorage.setItem(
      cacheKey(repo.info.fullName),
      JSON.stringify({ ts: Date.now(), data: repo })
    );
  } catch {
    // ignore localStorage write failures
  }
}

// next-themes resolves localStorage in the browser. Keep the server and
// hydration shell neutral until the first client snapshot is available.
const subscribe = () => () => undefined;

export function useRepos() {
  const { resolvedTheme } = useTheme();
  const mode = useSyncExternalStore(
    subscribe,
    () => resolvedTheme,
    () => undefined
  );

  const [{ theme: selected, repos: reposParam }, setParams] = useQueryStates(
    {
      theme: parseAsString,
      repos: parseAsString.withDefault("").withOptions({ history: "replace" }),
    },
    { history: "replace" }
  );

  const [repos, setRepos] = useState<LoadedRepo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadedFromUrl, setLoadedFromUrl] = useState(false);

  const theme =
    selected && Object.hasOwn(themes, selected)
      ? themes[selected]
      : themes[mode === "light" ? "light" : "dark"];

  const updateReposParam = useCallback(
    (loadedRepos: LoadedRepo[]) => {
      const value = loadedRepos.map((r) => r.info.fullName).join(",");
      // Returning to the landing from a deep link needs its server preview.
      setParams({ repos: value || null }, { shallow: Boolean(value) });
    },
    [setParams]
  );

  const setThemeId = useCallback(
    (id: string) => {
      setParams({ theme: id });
    },
    [setParams]
  );

  const mergeRepos = useCallback((next: LoadedRepo[]) => {
    setRepos((prev) => {
      const map = new Map(prev.map((r) => [r.info.fullName.toLowerCase(), r]));
      for (const repo of next) {
        map.set(repo.info.fullName.toLowerCase(), repo);
      }
      return Array.from(map.values());
    });
  }, []);

  // Instant render from local cache, then refresh from network.
  useEffect(() => {
    if (loadedFromUrl) {
      return;
    }
    if (!reposParam) {
      setLoadedFromUrl(true);
      return;
    }

    const repoList = reposParam.split(",").filter(Boolean).slice(0, 5);

    // 1) Hydrate instantly from localStorage
    const cached = repoList
      .map((name) => readCachedRepo(name))
      .filter((r): r is LoadedRepo => Boolean(r));
    if (cached.length > 0) {
      mergeRepos(cached);
    }

    // 2) Refresh in background (and fill misses)
    (async () => {
      setLoading(true);
      try {
        const fetched = await Promise.all(
          repoList.map(async (fullName) => {
            const [owner, repo] = fullName.split("/");
            if (!(owner && repo)) {
              return null;
            }
            try {
              const res = await fetch(repoApiUrl(owner, repo));
              const data = await res.json();
              if (!res.ok) {
                return null;
              }
              const loaded: LoadedRepo = {
                estimated: Boolean(data.estimated),
                info: data.info,
                history: data.history,
              };
              writeCachedRepo(loaded);
              return loaded;
            } catch {
              return null;
            }
          })
        );
        const valid = fetched.filter((r): r is LoadedRepo => Boolean(r));
        if (!(valid.length || cached.length)) {
          updateReposParam([]);
          setError(
            "Couldn’t load the linked repositories. Check their names or try again."
          );
        }
        if (valid.length && valid.length < repoList.length) {
          setError(
            "Some linked repositories could not be refreshed. Check the names and try again."
          );
        }
        mergeRepos(valid);
      } finally {
        setLoading(false);
        setLoadedFromUrl(true);
      }
    })();
  }, [reposParam, loadedFromUrl, mergeRepos, updateReposParam]);

  const addRepo = useCallback(
    async (owner: string, repo: string) => {
      const fullName = `${owner}/${repo}`;

      if (
        repos.some(
          (r) => r.info.fullName.toLowerCase() === fullName.toLowerCase()
        )
      ) {
        setError("Repo already added");
        return false;
      }

      setLoading(true);
      setError("");

      try {
        const res = await fetch(repoApiUrl(owner, repo));
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Failed to fetch repo");
          return false;
        }

        const loaded: LoadedRepo = {
          estimated: Boolean(data.estimated),
          info: data.info,
          history: data.history,
        };
        if (
          repos.some(
            (r) =>
              r.info.fullName.toLowerCase() ===
              loaded.info.fullName.toLowerCase()
          )
        ) {
          setError("Repo already added");
          return false;
        }
        writeCachedRepo(loaded);

        const updated = [...repos, loaded];
        setRepos(updated);
        updateReposParam(updated);
        return true;
      } catch {
        setError("Failed to fetch star data. Try again.");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [repos, updateReposParam]
  );

  const removeRepo = useCallback(
    (name: string) => {
      setError("");
      const updated = repos.filter((r) => r.info.fullName !== name);
      setRepos(updated);
      updateReposParam(updated);
    },
    [repos, updateReposParam]
  );

  return {
    restoring: Boolean(reposParam) && !loadedFromUrl,
    repos,
    loading,
    error,
    themeReady: Boolean(mode || (selected && Object.hasOwn(themes, selected))),
    theme,
    setThemeId,
    addRepo,
    removeRepo,
  };
}
