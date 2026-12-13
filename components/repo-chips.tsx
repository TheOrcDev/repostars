"use client";

import { X } from "lucide-react";
import { themes } from "@/lib/themes";

interface RepoChipsProps {
  disabled: boolean;
  onRemove: (name: string) => void;
  repos: string[];
  themeId: string;
}

export function RepoChips({
  disabled,
  repos,
  themeId,
  onRemove,
}: RepoChipsProps) {
  const { lineColors } = themes[themeId];
  return (
    <ul
      aria-hidden={!repos.length}
      aria-label="Compared repositories"
      className="mb-5 flex min-h-10 flex-wrap gap-2 text-white"
      data-slot="workspace-repos"
    >
      {repos.map((name, i) => (
        <li
          className="flex max-w-full items-center gap-1.5 rounded-full border border-white/25 bg-[#0c122ad9] pr-0.5 pl-3 text-[13px] shadow-sm backdrop-blur-md sm:gap-2 sm:pl-3.5 sm:text-sm"
          key={name}
        >
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full ring-1 ring-white/20"
            style={{ background: lineColors[i % lineColors.length] }}
          />
          <a
            aria-label={`Open ${name} on GitHub in a new tab`}
            className="flex min-w-0 hover:underline"
            href={`https://github.com/${name}`}
            rel="noopener noreferrer"
            target="_blank"
            title={name}
          >
            <span className="truncate text-white/75">{name.split("/")[0]}</span>
            <span className="max-w-full shrink-0 truncate font-medium">
              /{name.split("/")[1]}
            </span>
          </a>
          <button
            aria-label={`Remove ${name}`}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-50"
            disabled={disabled}
            onClick={() => onRemove(name)}
            type="button"
          >
            <X aria-hidden size={15} />
          </button>
        </li>
      ))}
    </ul>
  );
}
