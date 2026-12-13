import { describe, expect, it } from "vitest";
import snapshot from "@/lib/example-snapshot.json";
import { EXAMPLE_REPOS, formatAsOf, toExampleData } from "./example-series";
import type { RepoData } from "./repo-cache";

function repo(name: string, points: number, estimated = false): RepoData {
  const [owner, repoName] = name.split("/");
  return {
    estimated,
    history: Array.from({ length: points }, (_, i) => ({
      date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
      stars: i * 10,
    })),
    info: {
      createdAt: "2024-01-01T00:00:00Z",
      description: "",
      fullName: name,
      id: 1,
      language: null,
      owner,
      repo: repoName,
      stars: (points - 1) * 10,
    },
  };
}

describe("toExampleData", () => {
  it("samples to at most ~240 points and keeps the exact last total", () => {
    const data = toExampleData([repo("a/one", 1000), repo("b/two", 50)]);
    expect(data?.series[0].data.length).toBeLessThanOrEqual(251);
    expect(data?.series[0].data.at(-1)).toEqual({
      date: "2026-09-26",
      stars: 9990,
    });
    expect(data?.series[1].data).toHaveLength(50);
    expect(data?.asOf).toBe("2026-09-26");
    expect(data?.names).toEqual(["a/one", "b/two"]);
  });

  it("rejects estimated or empty histories", () => {
    expect(toExampleData([repo("a/one", 10, true)])).toBeNull();
    expect(toExampleData([repo("a/one", 1)])).toBeNull();
  });
});

describe("example snapshot", () => {
  it("covers the example repos with exact history", () => {
    expect(snapshot.names).toEqual(EXAMPLE_REPOS);
    for (const s of snapshot.series) {
      expect(s.estimated).toBe(false);
      expect(s.data.length).toBeGreaterThan(10);
    }
    expect(formatAsOf(snapshot.asOf)).not.toBe("");
  });
});

describe("formatAsOf", () => {
  it("formats in UTC", () => {
    expect(formatAsOf("2026-12-13")).toBe("Dec 13, 2026");
    expect(formatAsOf("nope")).toBe("");
  });
});
