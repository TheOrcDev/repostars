import { Suspense } from "react";
import { GitHubStarsButton } from "@/components/github-stars-button";
import { Logo } from "@/components/logo";
import { ModeToggle } from "./mode-toggle";

export function Header() {
  return (
    <header className="masthead sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <a
          aria-label="RepoStars home"
          className="flex items-center gap-2.5"
          href="/"
        >
          <Logo className="size-8 text-violet-600 dark:text-violet-400" />
          <span className="font-bold text-xl tracking-tight">RepoStars</span>
        </a>

        <div className="flex items-center gap-3">
          <Suspense
            fallback={
              <span
                aria-hidden="true"
                className="h-8 w-16 animate-pulse rounded-lg bg-muted"
              />
            }
          >
            <GitHubStarsButton />
          </Suspense>
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
