import type { Metadata } from "next";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import { type ExampleData, getExample } from "@/components/example";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { HomeContent } from "@/components/home-content";
import { parseOgRepoNames } from "@/lib/og/load-og-repos";
import { shareImageFor } from "@/lib/og/share-image";
import { searchParamsCache } from "@/lib/search-params";
import { defaultTheme, themes } from "@/lib/themes";

interface PageProps {
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const { repos, theme } = await searchParamsCache.parse(searchParams);
  const repoList = parseOgRepoNames(repos);
  const repoText = repoList.join(" · ");
  const themeName = themes[theme]?.name ?? themes[defaultTheme].name;
  const image = shareImageFor({ repos: repoList, themeId: theme, themeName });
  const title =
    repoList.length > 0
      ? `RepoStars — ${repoText}`
      : "RepoStars — GitHub Star History Charts";
  const description =
    repoList.length > 0
      ? `Compare star history for ${repoText} on RepoStars.${theme ? ` Theme: ${theme}.` : ""}`
      : "Track, compare, and visualize GitHub star history with beautiful themeable charts.";

  // A page-level `openGraph` / `twitter` replaces the layout's whole object,
  // so the site-wide fields are repeated here.
  return {
    title,
    description,
    openGraph: {
      description,
      images: [image],
      locale: "en_US",
      siteName: "RepoStars",
      title,
      type: "website",
      // Only the bare site claims the root URL: on a share link it would
      // send Facebook and LinkedIn to the homepage card instead.
      url: repoList.length > 0 ? undefined : "https://repostars.dev",
    },
    twitter: {
      card: "summary_large_image",
      creator: "@theorcdev",
      description,
      images: [{ alt: image.alt, url: image.url }],
      title,
    },
  };
}

async function Workspace({
  example,
  searchParams,
}: PageProps & { example: Promise<ExampleData> }) {
  const { repos } = await searchParamsCache.parse(searchParams);
  return (
    <HomeContent
      example={repos ? null : await example}
      footer={<Footer />}
      header={<Header />}
    />
  );
}

export default function Home(props: PageProps) {
  // Started in the static shell so the example is prerendered (and
  // revalidated in the background) instead of fetched on each visit.
  const example = getExample();
  return (
    <Suspense
      fallback={
        <p className="min-h-[70vh] py-24 text-center" role="status">
          Loading RepoStars…
        </p>
      }
    >
      <Workspace {...props} example={example} />
    </Suspense>
  );
}
