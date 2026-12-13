import { stat } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  REPO_OG_VERSION,
  SITE_SHARE_IMAGE,
  shareImageFor,
} from "@/lib/og/share-image";

const MAX_SITE_IMAGE_BYTES = 500 * 1024;
const SITE_IMAGE_URL = /^\/og-image\.jpg\?v=\d+$/;

describe("shareImageFor", () => {
  it("uses the static site card when no repos are shared", () => {
    expect(
      shareImageFor({ repos: [], themeId: "neon", themeName: "Neon" })
    ).toBe(SITE_SHARE_IMAGE);
    expect(SITE_SHARE_IMAGE.url).toMatch(SITE_IMAGE_URL);
  });

  it("keeps the live per-repo card for share links", () => {
    const image = shareImageFor({
      repos: ["vercel/next.js", "47ng/nuqs"],
      themeId: "dark",
      themeName: "Dark",
    });
    const url = new URL(image.url, "https://repostars.dev");
    expect(url.pathname).toBe("/api/og");
    expect(url.searchParams.get("repos")).toBe("vercel/next.js,47ng/nuqs");
    expect(url.searchParams.get("theme")).toBe("dark");
    expect(url.searchParams.get("ogv")).toBe(REPO_OG_VERSION);
    expect(image.alt).toBe(
      "Star history chart for vercel/next.js · 47ng/nuqs (Dark theme)"
    );
    expect(image).toMatchObject({ height: 630, width: 1200 });
  });
});

describe("site share image file", () => {
  const file = join(process.cwd(), "public", "og-image.jpg");

  it("is a 1200×630 JPEG small enough for every unfurler", async () => {
    const metadata = await sharp(file).metadata();
    expect(metadata).toMatchObject({
      format: "jpeg",
      height: SITE_SHARE_IMAGE.height,
      width: SITE_SHARE_IMAGE.width,
    });
    expect((await stat(file)).size).toBeLessThan(MAX_SITE_IMAGE_BYTES);
  });
});
