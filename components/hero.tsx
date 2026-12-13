import { Landscape } from "./landscape";
import { RepoSearch } from "./repo-search";

const examples = ["react/react", "shadcn-ui/ui", "denoland/deno"];

interface HeroProps {
  error: string;
  loading: boolean;
  onAdd: (owner: string, repo: string) => Promise<boolean>;
}

export function Hero({ error, loading, onAdd }: HeroProps) {
  return (
    <section className="summit" id="compare">
      <Landscape />
      <h1>
        GitHub star <em>history</em>
      </h1>
      <p className="intro">
        Track growth and compare up to five GitHub repositories.
      </p>
      <div className="lookup">
        <RepoSearch landing loading={loading} onAdd={onAdd} repoCount={0} />
        {error && (
          <p className="mt-2 text-sm" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="suggestions">
        <span>Try</span>
        {examples.map((name) => {
          const [owner, repo] = name.split("/");
          return (
            <button
              disabled={loading}
              key={name}
              onClick={() => onAdd(owner, repo)}
              type="button"
            >
              {name}
            </button>
          );
        })}
      </div>
    </section>
  );
}
