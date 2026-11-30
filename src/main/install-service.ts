import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import * as tar from "tar";
import {
  buildDirectoryName,
  extensionDirectory,
  extensionStoreDirectory,
  isValidPackageName,
  isValidVersion,
  parseBuildDirectoryName,
  parseChecksumSidecar,
} from "./install-layout";

import type { InstalledExtensionInfo, InstallResult } from "../common/types";

const execFileAsync = promisify(execFile);

export type Fetch = typeof fetch;

export interface InstallServiceOptions {
  /** `<userData>/extensions`, the root of Freelens v2's managed installs. */
  extensionsRoot: string;
  /** `<userData>`, where the host keeps the `extension-store` of every extension. */
  userDataDirectory: string;
  /** The host's proxy-aware `fetch` (`Main.Util.fetch`). */
  fetch: Fetch;
  /** Where downloads are unpacked before they are moved into place. */
  tempDirectory?: string;
}

const userAgent = "Freelens-Package-Manager";

export class InstallService {
  constructor(private readonly options: InstallServiceOptions) {}

  private get tempDirectory() {
    return this.options.tempDirectory ?? os.tmpdir();
  }

  private async download(url: string): Promise<Buffer> {
    const response = await this.options.fetch(url, { headers: { "User-Agent": userAgent }, redirect: "follow" });

    if (!response.ok) {
      throw new Error(`Failed to download ${url}: HTTP ${response.status}`);
    }

    return Buffer.from(await response.arrayBuffer());
  }

  /**
   * The SHA-256 a `.sha256` sidecar next to `url` publishes, as Freelens v2's
   * own installer looks for it, or undefined when there is no sidecar.
   */
  private async fetchPublishedChecksum(url: string): Promise<string | undefined> {
    let response: Response;

    try {
      response = await this.options.fetch(`${url}.sha256`, {
        headers: { "User-Agent": userAgent },
        redirect: "follow",
      });
    } catch {
      return undefined;
    }

    if (!response.ok) {
      return undefined;
    }

    const fileName = path.posix.basename(new URL(url).pathname);

    return parseChecksumSidecar(await response.text(), fileName);
  }

  private async extractTarball(archive: Buffer, destination: string): Promise<void> {
    const archivePath = path.join(this.tempDirectory, `freelens-pm-${process.pid}-${Date.now()}.tgz`);

    await fs.writeFile(archivePath, archive);

    try {
      await fs.mkdir(destination, { recursive: true });
      // npm tarballs keep everything below "package/", GitHub archives below
      // "<repo>-<ref>/": strip the top-level directory either way.
      await tar.extract({ file: archivePath, cwd: destination, strip: 1 });
    } finally {
      await fs.rm(archivePath, { force: true });
    }
  }

  /**
   * Moves a directory, also across file systems: the temporary directory and
   * the user data directory are often on different ones on Linux.
   */
  private async move(source: string, destination: string): Promise<void> {
    try {
      await fs.rename(source, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EXDEV") {
        throw error;
      }

      await fs.cp(source, destination, { recursive: true, verbatimSymlinks: true });
      await fs.rm(source, { recursive: true, force: true });
    }
  }

  private async buildFromSource(directory: string): Promise<void> {
    let packageManager: "pnpm" | "npm" | undefined;

    for (const candidate of ["pnpm", "npm"] as const) {
      try {
        await execFileAsync(candidate, ["--version"], { shell: process.platform === "win32" });
        packageManager = candidate;
        break;
      } catch {
        // try the next one
      }
    }

    if (!packageManager) {
      throw new Error(
        "Neither pnpm nor npm is available. " +
          "Freelens may not see your shell's PATH; disable 'Install from Source' in the " +
          "Extension Manager settings and install from pre-built releases instead.",
      );
    }

    const run = (args: string[]) =>
      execFileAsync(packageManager, args, {
        cwd: directory,
        shell: process.platform === "win32",
        maxBuffer: 64 * 1024 * 1024,
      });

    console.log(`[PACKAGE-MANAGER] Installing dependencies with ${packageManager}`);
    await run(["install"]);
    console.log("[PACKAGE-MANAGER] Building the extension");
    await run(["run", "build"]);
  }

  private async downloadSource(repoUrl: string): Promise<Buffer> {
    const [owner, repo] = new URL(repoUrl).pathname.split("/").filter(Boolean);

    if (!owner || !repo) {
      throw new Error(`Not a GitHub repository URL: ${repoUrl}`);
    }

    let lastError: unknown;

    for (const branch of ["main", "master"]) {
      const archiveUrl = `https://github.com/${owner}/${repo}/archive/refs/heads/${branch}.tar.gz`;

      try {
        console.log(`[PACKAGE-MANAGER] Downloading ${archiveUrl}`);
        return await this.download(archiveUrl);
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError;
  }

  /**
   * Installs an extension from a release tarball, or builds it from the
   * default branch of its repository when there is no release and the user
   * allowed source installs.
   *
   * The build lands at `<extensionsRoot>/<sanitized-name>/<version>-<digest8>/`,
   * where Freelens discovers and adopts it. Any previous build of the same
   * extension is removed first: the host prefers the build it has a record of,
   * so a new build next to a recorded one would not be picked up.
   */
  async install(repoUrl: string, releaseUrl?: string, allowSourceInstall = false): Promise<InstallResult> {
    const stagingDirectory = path.join(this.tempDirectory, `freelens-pm-staging-${process.pid}-${Date.now()}`);

    try {
      let archive: Buffer;
      let checksumVerified = false;

      if (releaseUrl) {
        console.log(`[PACKAGE-MANAGER] Installing from release ${releaseUrl}`);
        archive = await this.download(releaseUrl);

        const published = await this.fetchPublishedChecksum(releaseUrl);
        const actual = createHash("sha256").update(archive).digest("hex");

        if (published) {
          if (published !== actual) {
            throw new Error(
              `The download of ${releaseUrl} does not match its published SHA-256 checksum, so it was not installed`,
            );
          }

          checksumVerified = true;
        }
      } else if (allowSourceInstall) {
        console.log(`[PACKAGE-MANAGER] Installing from source of ${repoUrl}`);
        archive = await this.downloadSource(repoUrl);
      } else {
        throw new Error(
          "No pre-built release available for this extension. " +
            "To install from source code, enable 'Install from Source' in the Extension Manager settings.",
        );
      }

      await this.extractTarball(archive, stagingDirectory);

      const manifest = JSON.parse(await fs.readFile(path.join(stagingDirectory, "package.json"), "utf-8"));

      if (!isValidPackageName(manifest.name)) {
        throw new Error(`The package.json of the extension has no valid name: ${JSON.stringify(manifest.name)}`);
      }

      if (!isValidVersion(manifest.version)) {
        throw new Error(
          `The package.json of ${manifest.name} has no valid version: ${JSON.stringify(manifest.version)}`,
        );
      }

      if (!releaseUrl) {
        await this.buildFromSource(stagingDirectory);
      }

      const digest = createHash("sha256").update(archive).digest("hex");
      const targetParent = extensionDirectory(this.options.extensionsRoot, manifest.name);
      const target = path.join(targetParent, buildDirectoryName(manifest.version, digest));

      console.log(`[PACKAGE-MANAGER] Installing ${manifest.name}@${manifest.version} to ${target}`);
      await fs.rm(targetParent, { recursive: true, force: true });
      await fs.mkdir(targetParent, { recursive: true });
      await this.move(stagingDirectory, target);

      return { success: true, name: manifest.name, checksumVerified };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      console.error("[PACKAGE-MANAGER] Installation failed:", message);

      return { success: false, error: message };
    } finally {
      await fs.rm(stagingDirectory, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  /**
   * The extensions below the managed root, as the host discovers them: either
   * `<name>/<version>-<digest8>/` builds, the newest one counting, or an
   * unpacked extension directly in `<name>/`. Development installs, which are
   * registered in place elsewhere, are not listed.
   */
  async getInstalledExtensions(): Promise<InstalledExtensionInfo[]> {
    const root = this.options.extensionsRoot;
    const installed: InstalledExtensionInfo[] = [];
    let entries: import("node:fs").Dirent[];

    try {
      entries = await fs.readdir(root, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error("[PACKAGE-MANAGER] Could not read the extensions directory:", error);
      }

      return [];
    }

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) {
        continue;
      }

      const directory = path.join(root, entry.name);
      const manifest = (await readManifest(directory)) ?? (await readNewestBuildManifest(directory));

      if (manifest) {
        installed.push(manifest);
      }
    }

    return installed;
  }

  /**
   * Removes every build of the extension and its saved preferences. Freelens
   * notices that the directory is gone and unloads the extension.
   */
  async uninstall(name: string): Promise<InstallResult> {
    try {
      if (!isValidPackageName(name)) {
        throw new Error(`Not a valid extension name: ${JSON.stringify(name)}`);
      }

      await fs.rm(extensionDirectory(this.options.extensionsRoot, name), { recursive: true, force: true });
      await fs
        .rm(extensionStoreDirectory(this.options.userDataDirectory, name), { recursive: true, force: true })
        .catch((error) => console.warn("[PACKAGE-MANAGER] Could not remove the extension store:", error));

      return { success: true, name };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      console.error("[PACKAGE-MANAGER] Uninstallation failed:", message);

      return { success: false, error: message };
    }
  }
}

async function readManifest(directory: string): Promise<InstalledExtensionInfo | undefined> {
  try {
    const manifest = JSON.parse(await fs.readFile(path.join(directory, "package.json"), "utf-8"));

    return typeof manifest.name === "string"
      ? { name: manifest.name, version: typeof manifest.version === "string" ? manifest.version : "unknown" }
      : undefined;
  } catch {
    return undefined;
  }
}

async function readNewestBuildManifest(directory: string): Promise<InstalledExtensionInfo | undefined> {
  let builds: string[];

  try {
    builds = (await fs.readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && parseBuildDirectoryName(entry.name))
      .map((entry) => entry.name);
  } catch {
    return undefined;
  }

  // Newest modification first: a build is only ever superseded by a later one.
  const withTimes = await Promise.all(
    builds.map(async (build) => ({ build, mtime: (await fs.stat(path.join(directory, build))).mtimeMs })),
  );

  for (const { build } of withTimes.sort((a, b) => b.mtime - a.mtime)) {
    const manifest = await readManifest(path.join(directory, build));

    if (manifest) {
      return manifest;
    }
  }

  return undefined;
}
