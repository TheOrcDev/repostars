import { OG_HEIGHT, OG_WIDTH } from "@/lib/og/og-card";

/**
 * Which picture a shared RepoStars link shows.
 *
 * - No repos: the site's own card, a static JPEG rendered by
 *   `pnpm og:site` (night sky, headline, example chart).
 * - With repos: the live per-repo card from `/api/og`.
 *
 * Bump a version whenever its image changes so X, Slack, Discord and
 * LinkedIn refetch instead of serving their cached copy.
 */
export const SITE_OG_VERSION = "6";
export const REPO_OG_VERSION = "5";

export interface ShareImage {
  alt: string;
  height: number;
  type?: string;
  url: string;
  width: number;
}

export const SITE_SHARE_IMAGE: ShareImage = {
  alt: "RepoStars: GitHub star history. A glowing chart compares the star growth of ollama/ollama and langchain-ai/langchain over a night sky.",
  height: OG_HEIGHT,
  type: "image/jpeg",
  url: `/og-image.jpg?v=${SITE_OG_VERSION}`,
  width: OG_WIDTH,
};

interface RepoShareOptions {
  repos: string[];
  themeId?: string | null;
  themeName: string;
}

export function shareImageFor({
  repos,
  themeId,
  themeName,
}: RepoShareOptions): ShareImage {
  if (repos.length === 0) {
    return SITE_SHARE_IMAGE;
  }
  const params = new URLSearchParams({ repos: repos.join(",") });
  if (themeId) {
    params.set("theme", themeId);
  }
  params.set("ogv", REPO_OG_VERSION);
  return {
    alt: `Star history chart for ${repos.join(" · ")} (${themeName} theme)`,
    height: OG_HEIGHT,
    url: `/api/og?${params.toString()}`,
    width: OG_WIDTH,
  };
}
