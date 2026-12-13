import type { Metadata } from "next";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { Example } from "@/components/example";
import { Footer } from "@/components/footer";
import { HomeContent } from "@/components/home-content";
import { parseOgRepoNames } from "@/lib/og/load-og-repos";
import { searchParamsCache } from "@/lib/search-params";
import { defaultTheme, themes } from "@/lib/themes";

interface PageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const { repos, theme } = await searchParamsCache.parse(searchParams);
  const params = new URLSearchParams();
  if (repos) {
    params.set("repos", repos);
  }
  if (theme) {
    params.set("theme", theme);
  }

  const repoList = parseOgRepoNames(repos);
  const repoText =
    repoList.length > 0 ? repoList.join(" · ") : "GitHub repositories";
  const themeName = themes[theme]?.name ?? themes[defaultTheme].name;

  // Bump whenever the OG image design changes so link crawlers refetch it.
  const ogVersion = "5";
  const ogUrl =
    repoList.length > 0
      ? `/api/og?${params.toString()}&ogv=${ogVersion}`
      : `/api/og?ogv=${ogVersion}`;

  return {
    title:
      repoList.length > 0
        ? `RepoStars — ${repoText}`
        : "RepoStars — GitHub Star History Charts",
    description:
      repoList.length > 0
        ? `Compare star history for ${repoText} on RepoStars.${theme ? ` Theme: ${theme}.` : ""}`
        : "Track, compare, and visualize GitHub star history with beautiful themeable charts.",
    openGraph: {
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          alt:
            repoList.length > 0
              ? `Star history chart for ${repoText} (${themeName} theme)`
              : `RepoStars — ${repoText}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      images: [ogUrl],
    },
  };
}

async function Workspace({ searchParams }: PageProps) {
  // A full navigation (e.g. the home link) resets client state. Shallow
  // nuqs edits inside the workspace keep the current chart mounted.
  const { repos } = await searchParamsCache.parse(searchParams);
  return (
    <HomeContent key={repos}>
      <Suspense
        fallback={
          <div className="preview preview-loading" role="status">
            Loading comparison…
          </div>
        }
      >
        <Example />
      </Suspense>
    </HomeContent>
  );
}

export default function Home(props: PageProps) {
  return (
    <>
      <main>
        <Suspense
          fallback={
            <p className="min-h-[70vh] py-24 text-center" role="status">
              Loading RepoStars…
            </p>
          }
        >
          <Workspace {...props} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
