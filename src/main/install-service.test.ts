import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as tar from "tar";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildDirectoryName,
  extensionDirectory,
  isValidPackageName,
  parseBuildDirectoryName,
  parseChecksumSidecar,
  sanitizeExtensionName,
} from "./install-layout";
import { type Fetch, InstallService } from "./install-service";

let workDirectory: string;
let userData: string;
let extensionsRoot: string;

beforeEach(async () => {
  workDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "pm-test-"));
  userData = path.join(workDirectory, "userData");
  extensionsRoot = path.join(userData, "extensions");
  await fs.mkdir(extensionsRoot, { recursive: true });
});

afterEach(async () => {
  await fs.rm(workDirectory, { recursive: true, force: true });
});

/** An npm-style tarball: everything below "package/". */
async function makeTarball(manifest: Record<string, unknown>): Promise<Buffer> {
  const source = path.join(workDirectory, `src-${Math.random().toString(16).slice(2)}`);

  await fs.mkdir(path.join(source, "package", "dist"), { recursive: true });
  await fs.writeFile(path.join(source, "package", "package.json"), JSON.stringify(manifest));
  await fs.writeFile(path.join(source, "package", "dist", "main.js"), "export default class {}");

  const file = path.join(source, "out.tgz");

  await tar.create({ gzip: true, file, cwd: source }, ["package"]);

  return fs.readFile(file);
}

function fakeFetch(files: Record<string, Buffer | string>): Fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const body = files[url];

    if (body === undefined) {
      return new Response("not found", { status: 404 });
    }

    return new Response(typeof body === "string" ? body : new Uint8Array(body), { status: 200 });
  }) as Fetch;
}

function service(fetch: Fetch) {
  return new InstallService({ extensionsRoot, userDataDirectory: userData, fetch, tempDirectory: workDirectory });
}

const releaseUrl = "https://github.com/o/r/releases/download/v2.0.0/ext-2.0.0.tgz";
const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

describe("InstallService", () => {
  it("installs a release into the v2 managed layout", async () => {
    const tarball = await makeTarball({ name: "@thatcatdev/k-menu", version: "2.0.0" });
    const result = await service(fakeFetch({ [releaseUrl]: tarball })).install("https://github.com/o/r", releaseUrl);

    expect(result).toEqual({ success: true, name: "@thatcatdev/k-menu", checksumVerified: false });

    const build = path.join(extensionsRoot, "thatcatdev--k-menu", buildDirectoryName("2.0.0", sha256(tarball)));
    const manifest = JSON.parse(await fs.readFile(path.join(build, "package.json"), "utf-8"));

    expect(manifest.version).toBe("2.0.0");
    await expect(fs.access(path.join(build, "dist", "main.js"))).resolves.toBeUndefined();
  });

  it("checks the download against a published .sha256 sidecar", async () => {
    const tarball = await makeTarball({ name: "ext", version: "2.0.0" });
    const ok = await service(
      fakeFetch({ [releaseUrl]: tarball, [`${releaseUrl}.sha256`]: `${sha256(tarball)}  ext-2.0.0.tgz\n` }),
    ).install("https://github.com/o/r", releaseUrl);

    expect(ok.success).toBe(true);
    expect(ok.checksumVerified).toBe(true);

    const bad = await service(fakeFetch({ [releaseUrl]: tarball, [`${releaseUrl}.sha256`]: "0".repeat(64) })).install(
      "https://github.com/o/r",
      releaseUrl,
    );

    expect(bad.success).toBe(false);
    expect(bad.error).toMatch(/does not match/);
  });

  it("replaces the previous build on update, so that Freelens adopts the new one", async () => {
    const v1 = await makeTarball({ name: "ext", version: "2.0.0" });
    const v2 = await makeTarball({ name: "ext", version: "2.1.0" });

    await service(fakeFetch({ [releaseUrl]: v1 })).install("https://github.com/o/r", releaseUrl);
    await service(fakeFetch({ [releaseUrl]: v2 })).install("https://github.com/o/r", releaseUrl);

    const builds = await fs.readdir(path.join(extensionsRoot, "ext"));

    expect(builds).toEqual([buildDirectoryName("2.1.0", sha256(v2))]);
    expect(await service(fakeFetch({})).getInstalledExtensions()).toEqual([{ name: "ext", version: "2.1.0" }]);
  });

  it("refuses a package name that would leave the extensions root", async () => {
    const tarball = await makeTarball({ name: "../../evil", version: "1.0.0" });
    const result = await service(fakeFetch({ [releaseUrl]: tarball })).install("https://github.com/o/r", releaseUrl);

    expect(result.success).toBe(false);
    expect(await fs.readdir(extensionsRoot)).toEqual([]);
  });

  it("refuses a source install unless it is allowed", async () => {
    const result = await service(fakeFetch({})).install("https://github.com/o/r");

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Install from Source/);
  });

  it("lists managed builds and unpacked directories, and uninstalls with the extension store", async () => {
    const tarball = await makeTarball({ name: "@scope/a", version: "2.0.0" });

    await service(fakeFetch({ [releaseUrl]: tarball })).install("https://github.com/o/r", releaseUrl);
    await fs.mkdir(path.join(extensionsRoot, "b"), { recursive: true });
    await fs.writeFile(path.join(extensionsRoot, "b", "package.json"), JSON.stringify({ name: "b", version: "1.0.0" }));
    await fs.mkdir(path.join(userData, "extension-store", "@scope", "a"), { recursive: true });

    const installService = service(fakeFetch({}));
    const installed = await installService.getInstalledExtensions();

    expect(installed.sort((x, y) => x.name.localeCompare(y.name))).toEqual([
      { name: "@scope/a", version: "2.0.0" },
      { name: "b", version: "1.0.0" },
    ]);

    expect(await installService.uninstall("@scope/a")).toEqual({ success: true, name: "@scope/a" });
    expect(await fs.readdir(extensionsRoot)).toEqual(["b"]);
    expect(await fs.readdir(path.join(userData, "extension-store", "@scope"))).toEqual([]);
  });

  it("answers no extensions when the extensions directory does not exist yet", async () => {
    await fs.rm(extensionsRoot, { recursive: true });

    expect(await service(fakeFetch({})).getInstalledExtensions()).toEqual([]);
  });
});

describe("install layout", () => {
  it("sanitizes names as Freelens does", () => {
    expect(sanitizeExtensionName("@thatcatdev/k-menu")).toBe("thatcatdev--k-menu");
    expect(sanitizeExtensionName("plain")).toBe("plain");
  });

  it("accepts npm package names only", () => {
    expect(isValidPackageName("@freelensapp/example-extension")).toBe(true);
    expect(isValidPackageName("../x")).toBe(false);
    expect(isValidPackageName("@a/b/c")).toBe(false);
    expect(isValidPackageName("..")).toBe(false);
    expect(() => extensionDirectory("/root", "..")).toThrow();
  });

  it("names builds as <version>-<digest8>", () => {
    expect(buildDirectoryName("2.0.0", "ABCDEF0123456789")).toBe("2.0.0-abcdef01");
    expect(parseBuildDirectoryName("2.0.0-rc.1-abcdef01")).toEqual({ version: "2.0.0-rc.1", digest: "abcdef01" });
    expect(parseBuildDirectoryName("dist")).toBeUndefined();
  });

  it("reads checksum sidecars", () => {
    const digest = "a".repeat(64);

    expect(parseChecksumSidecar(digest, "x.tgz")).toBe(digest);
    expect(parseChecksumSidecar(`${digest}  x.tgz`, "x.tgz")).toBe(digest);
    expect(parseChecksumSidecar(`${"b".repeat(64)}  y.tgz\n${digest} *x.tgz\n`, "x.tgz")).toBe(digest);
    expect(parseChecksumSidecar(`${"b".repeat(64)}  y.tgz\n${"c".repeat(64)}  z.tgz`, "x.tgz")).toBeUndefined();
  });
});
