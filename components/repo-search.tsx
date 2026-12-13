"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Plus, Search } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod/v4";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const TRAILING_SLASH_RE = /\/$/;
const GITHUB_URL_RE =
  /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w-]+)\/([\w.-]+)/i;
const GIT_SUFFIX = /\.git$/i;
const OWNER_REPO_RE = /^([^/]+)\/([^/]+)$/;

const repoSchema = z.object({
  repo: z
    .string()
    .min(1, "Enter a repo")
    .refine(
      (val) => {
        const trimmed = val.trim().replace(TRAILING_SLASH_RE, "");
        const urlMatch = trimmed.match(GITHUB_URL_RE);
        const shortMatch = trimmed.match(OWNER_REPO_RE);
        return urlMatch || shortMatch;
      },
      { message: 'Use "owner/repo" or paste a GitHub URL' }
    ),
});

type RepoFormValues = z.infer<typeof repoSchema>;

function parseRepoInput(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim().replace(TRAILING_SLASH_RE, "");
  const urlMatch = trimmed.match(GITHUB_URL_RE);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2].replace(GIT_SUFFIX, "") };
  }
  const shortMatch = trimmed.match(OWNER_REPO_RE);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }
  return null;
}

interface RepoSearchProps {
  landing?: boolean;
  loading: boolean;
  onAdd: (owner: string, repo: string) => Promise<boolean>;
  repoCount: number;
}

export function RepoSearch({
  onAdd,
  loading,
  repoCount,
  landing,
}: RepoSearchProps) {
  const form = useForm<RepoFormValues>({
    // zod v4 typing mismatch with @hookform/resolvers in current versions
    resolver: zodResolver(repoSchema as never) as never,
    defaultValues: { repo: "" },
  });

  async function onSubmit(data: RepoFormValues) {
    if (repoCount >= 5) {
      form.setError("repo", { message: "Maximum 5 repos for comparison" });
      return;
    }
    const parsed = parseRepoInput(data.repo);
    if (parsed) {
      const added = await onAdd(parsed.owner, parsed.repo);
      if (added) {
        form.reset();
      }
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <Controller
        control={form.control}
        name="repo"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel className="sr-only" htmlFor="repo">
              GitHub repository
            </FieldLabel>
            {/* The focus ring wraps the whole group so the input and its
                Add button read as one control. */}
            <div
              className="w-full rounded-lg transition-[box-shadow,border-color] focus-within:ring-3 focus-within:ring-ring/50 has-[input[aria-invalid=true]]:ring-3 has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40"
              data-slot="button-group"
            >
              <Search aria-hidden size={landing ? 21 : 18} />
              <Input
                {...field}
                aria-errormessage="repo-error"
                aria-invalid={fieldState.invalid}
                autoCapitalize="none"
                autoComplete="off"
                className="focus-visible:border-input focus-visible:ring-0 aria-invalid:ring-0"
                disabled={loading}
                id="repo"
                placeholder="owner/repo or GitHub URL"
                spellCheck={false}
              />
              <Button
                disabled={loading || !(landing || field.value.trim())}
                type="submit"
              >
                {loading && (
                  <span
                    aria-label="Fetching star history"
                    className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current"
                    role="status"
                  />
                )}
                {!loading && landing && (
                  <>
                    <span>
                      Chart<span className="hidden sm:inline"> repo</span>
                    </span>
                    <ArrowRight aria-hidden />
                  </>
                )}
                {!(loading || landing) && (
                  <>
                    <Plus aria-hidden />
                    Add
                  </>
                )}
              </Button>
            </div>
            {fieldState.invalid && (
              <FieldError errors={[fieldState.error]} id="repo-error" />
            )}
          </Field>
        )}
      />
    </form>
  );
}
