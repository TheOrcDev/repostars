/** Markdown snippet that embeds the first repo's chart in a README. */
export function readmeEmbedCode(repoNames: string[], themeId: string) {
  const repo = repoNames[0];
  if (!repo) {
    return "";
  }
  const img = `https://repostars.dev/api/embed?repo=${encodeURIComponent(repo)}&theme=${encodeURIComponent(themeId)}`;
  const link = `https://repostars.dev/?repos=${encodeURIComponent(repo)}&theme=${encodeURIComponent(themeId)}`;
  return `[![RepoStars](${img})](${link})`;
}
