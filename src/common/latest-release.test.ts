import { describe, expect, it } from "vitest";
import { fetchLatestRelease, withLiveRelease } from "./latest-release";

import type { PackageRepoDetail } from "./types";

const githubRelease = (tag: string) => ({
  id: 1,
  tag_name: tag,
  name: tag,
  draft: false,
  prerelease: false,
  created_at: "2026-11-30T18:00:00Z",
  published_at: "2026-11-30T18:01:00Z",
  body: "notes",
  assets: [
    {
      name: `ext-${tag.slice(1)}.tgz.sha256`,
      size: 90,
      download_count: 0,
      browser_download_url: `https://example.test/${tag}/ext.tgz.sha256`,
    },
    {
      name: `ext-${tag.slice(1)}.tgz`,
      size: 1000,
      download_count: 3,
      browser_download_url: `https://example.test/${tag}/ext.tgz`,
    },
  ],
});

function fakeFetch(routes: Record<string, unknown>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const body = routes[String(input)];

    return body === undefined
      ? new Response("not found", { status: 404 })
      : new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
}

const details = (tag: string | null, engines = "^1.6.0") =>
  ({
    name: "ext",
    packageJson: { name: "@o/ext", version: tag?.slice(1) ?? "0.0.0", description: "", engines: { freelens: engines } },
    latestRelease: tag ? { tagName: tag, assets: [] } : null,
  }) as unknown as PackageRepoDetail;

describe("fetchLatestRelease", () => {
  it("reads the latest release and the package.json at its tag", async () => {
    const live = await fetchLatestRelease(
      "o/r",
      fakeFetch({
        "https://api.github.com/repos/o/r/releases/latest": githubRelease("v2.0.0"),
        "https://raw.githubusercontent.com/o/r/v2.0.0/package.json": {
          name: "@o/ext",
          version: "2.0.0",
          engines: { freelens: "^2.0.0" },
        },
      }),
    );

    expect(live?.release.tagName).toBe("v2.0.0");
    expect(live?.release.assets.map((asset) => [asset.name, asset.isTarGz])).toEqual([
      ["ext-2.0.0.tgz.sha256", false],
      ["ext-2.0.0.tgz", true],
    ]);
    expect(live?.packageJson?.engines?.freelens).toBe("^2.0.0");
  });

  it("answers undefined when GitHub has no release or refuses", async () => {
    expect(await fetchLatestRelease("o/r", fakeFetch({}))).toBeUndefined();
  });

  it("does not request anything for a malformed repository name", async () => {
    let called = false;
    const spy = (async () => {
      called = true;
      return new Response("{}");
    }) as unknown as typeof fetch;

    expect(await fetchLatestRelease("../../x", spy)).toBeUndefined();
    expect(called).toBe(false);
  });
});

describe("withLiveRelease", () => {
  const live = {
    release: { tagName: "v2.0.0", assets: [] } as never,
    packageJson: { name: "@o/ext", version: "2.0.0", description: "", engines: { freelens: "^2.0.0" } },
  };

  it("prefers a live release newer than the index, with its package.json", () => {
    const merged = withLiveRelease(details("v1.0.3"), live);

    expect(merged.latestRelease?.tagName).toBe("v2.0.0");
    expect(merged.packageJson.engines?.freelens).toBe("^2.0.0");
  });

  it("uses the live release when the index has none", () => {
    expect(withLiveRelease(details(null), live).latestRelease?.tagName).toBe("v2.0.0");
  });

  it("keeps the index when it is as new or newer, or when there is no live release", () => {
    const current = details("v2.0.0", "^2.0.0");

    expect(withLiveRelease(current, live)).toBe(current);
    expect(withLiveRelease(details("v2.1.0"), live).latestRelease?.tagName).toBe("v2.1.0");
    expect(withLiveRelease(current, undefined)).toBe(current);
  });
});
