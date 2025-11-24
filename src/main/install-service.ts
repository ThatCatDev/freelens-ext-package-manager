import { exec } from "node:child_process";
import { promisify } from "node:util";
import * as os from "node:os";
import * as path from "node:path";
import * as fs from "node:fs/promises";
import * as https from "node:https";
import * as tar from "tar";

const execAsync = promisify(exec);

export class InstallService {
  /**
   * Get the Freelens extensions directory
   * Freelens loads extensions from ~/.freelens/extensions/
   */
  private getExtensionsDir(): string {
    return path.join(os.homedir(), ".freelens", "extensions");
  }

  /**
   * Sanitize extension name following Freelens convention
   * Removes @ and replaces / with --
   * Example: @thatcatdev/k-menu → thatcatdev--k-menu
   */
  private sanitizeExtensionName(name: string): string {
    return name.replace("@", "").replace("/", "--");
  }

  /**
   * Download file from URL using https module
   */
  private async downloadFile(url: string, destPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const file = require("fs").createWriteStream(destPath);

      https.get(url, (response) => {
        // Follow redirects
        if (response.statusCode === 301 || response.statusCode === 302) {
          const redirectUrl = response.headers.location;
          if (redirectUrl) {
            file.close();
            require("fs").unlinkSync(destPath);
            this.downloadFile(redirectUrl, destPath).then(resolve).catch(reject);
            return;
          }
        }

        if (response.statusCode !== 200) {
          file.close();
          require("fs").unlinkSync(destPath);
          reject(new Error(`Failed to download: ${response.statusCode}`));
          return;
        }

        response.pipe(file);

        file.on("finish", () => {
          file.close();
          resolve();
        });
      }).on("error", (err) => {
        file.close();
        require("fs").unlinkSync(destPath);
        reject(err);
      });
    });
  }

  /**
   * Extract tarball to directory
   */
  private async extractTarball(archivePath: string, destDir: string): Promise<void> {
    await fs.mkdir(destDir, { recursive: true });

    await tar.extract({
      file: archivePath,
      cwd: destDir,
      strip: 1, // Strip the top-level directory from the archive
    });
  }

  /**
   * Install extension from GitHub repository or release
   * @param repoUrl - The GitHub repository URL
   * @param repoName - The repository name
   * @param releaseUrl - Optional URL to a pre-built .tgz release file
   * @param allowSourceInstall - Whether to allow building from source (default: false)
   */
  async installFromGitHub(
    repoUrl: string,
    repoName: string,
    releaseUrl?: string,
    allowSourceInstall = false,
  ): Promise<{ success: boolean; error?: string; tarballPath?: string }> {
    console.log(`[PACKAGE-MANAGER] installFromGitHub called`);
    console.log(`[PACKAGE-MANAGER]   repoUrl: ${repoUrl}`);
    console.log(`[PACKAGE-MANAGER]   repoName: ${repoName}`);
    console.log(`[PACKAGE-MANAGER]   releaseUrl: ${releaseUrl}`);

    let tempArchivePath: string | null = null;

    try {
      const extensionsDir = this.getExtensionsDir();
      console.log(`[PACKAGE-MANAGER] Extensions directory: ${extensionsDir}`);

      // Create a temporary directory to extract and inspect the extension
      const tempDir = path.join(os.tmpdir(), `freelens-ext-temp-${Date.now()}`);
      await fs.mkdir(tempDir, { recursive: true });

      let isFromRelease = false;

      // If release URL is provided, download from release
      if (releaseUrl) {
        console.log(`[PACKAGE-MANAGER] Installing from release: ${releaseUrl}`);
        tempArchivePath = path.join(os.tmpdir(), `${repoName}-${Date.now()}.tgz`);
        console.log(`[PACKAGE-MANAGER] Temp archive path: ${tempArchivePath}`);

        console.log(`[PACKAGE-MANAGER] Downloading file...`);
        await this.downloadFile(releaseUrl, tempArchivePath);
        console.log(`[PACKAGE-MANAGER] Download complete`);

        console.log(`[PACKAGE-MANAGER] Extracting tarball to temp directory...`);
        await this.extractTarball(tempArchivePath, tempDir);
        console.log(`[PACKAGE-MANAGER] Extraction complete`);

        console.log(`[PACKAGE-MANAGER] Cleaning up temp file...`);
        await fs.unlink(tempArchivePath);
        tempArchivePath = null;
        console.log(`[PACKAGE-MANAGER] Cleanup complete`);

        isFromRelease = true;
      }

      else {
        // No release URL provided - check if source install is allowed
        if (!allowSourceInstall) {
          throw new Error(
            "No pre-built release available for this extension. " +
            "To install from source code, enable 'Install from Source' in Extension Manager Settings."
          );
        }

        // Extract owner and repo from URL (e.g., https://github.com/owner/repo)
        console.log(`[PACKAGE-MANAGER] Installing from source (no release URL)`);
        const urlParts = repoUrl.split("/");
        const owner = urlParts[urlParts.length - 2];
        const repo = urlParts[urlParts.length - 1];
        console.log(`[PACKAGE-MANAGER] Owner: ${owner}, Repo: ${repo}`);

        // Try downloading archive from GitHub (try main first, then master)
        tempArchivePath = path.join(os.tmpdir(), `${repoName}-${Date.now()}.tar.gz`);
        let archiveUrl = `https://github.com/${owner}/${repo}/archive/refs/heads/main.tar.gz`;
        console.log(`[PACKAGE-MANAGER] Temp archive path: ${tempArchivePath}`);

        console.log(`[PACKAGE-MANAGER] Downloading ${archiveUrl}`);
        try {
          await this.downloadFile(archiveUrl, tempArchivePath);
          console.log(`[PACKAGE-MANAGER] Download complete (main branch)`);
        } catch (error) {
          // Try master branch if main fails
          console.log(`[PACKAGE-MANAGER] Main branch not found, trying master...`);
          archiveUrl = `https://github.com/${owner}/${repo}/archive/refs/heads/master.tar.gz`;
          console.log(`[PACKAGE-MANAGER] Downloading ${archiveUrl}`);
          await this.downloadFile(archiveUrl, tempArchivePath);
          console.log(`[PACKAGE-MANAGER] Download complete (master branch)`);
        }

        // Extract archive
        console.log(`[PACKAGE-MANAGER] Extracting to temp directory`);
        await this.extractTarball(tempArchivePath, tempDir);
        console.log(`[PACKAGE-MANAGER] Extraction complete`);

        // Clean up temp file
        console.log(`[PACKAGE-MANAGER] Cleaning up temp file...`);
        await fs.unlink(tempArchivePath);
        tempArchivePath = null;
        console.log(`[PACKAGE-MANAGER] Cleanup complete`);
      }

      // Read package.json to get the extension name
      console.log(`[PACKAGE-MANAGER] Reading package.json from temp directory...`);
      const packageJsonPath = path.join(tempDir, "package.json");
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf-8"));
      const extensionName = packageJson.name;
      console.log(`[PACKAGE-MANAGER] Extension name from package.json: ${extensionName}`);

      // Create the sanitized directory name
      const sanitizedName = this.sanitizeExtensionName(extensionName);
      const targetDir = path.join(extensionsDir, sanitizedName);
      console.log(`[PACKAGE-MANAGER] Target directory: ${targetDir}`);

      // Remove existing installation if it exists (must do this BEFORE building)
      try {
        const exists = await fs.access(targetDir).then(() => true).catch(() => false);
        if (exists) {
          console.log(`[PACKAGE-MANAGER] Removing existing installation at ${targetDir}`);
          await execAsync(`rm -rf "${targetDir}"`);
          console.log(`[PACKAGE-MANAGER] Removed existing installation`);
        } else {
          console.log(`[PACKAGE-MANAGER] No existing installation to remove`);
        }
      } catch (error) {
        console.error(`[PACKAGE-MANAGER] Error removing existing installation:`, error);
        throw error;
      }

      // Only build if installing from source (not from release)
      if (!isFromRelease) {
        console.log(`[PACKAGE-MANAGER] Installing from source - checking for package manager...`);

        // Try pnpm first, then npm
        let packageManager = "pnpm";
        try {
          const pnpmVersion = await execAsync("pnpm --version");
          console.log(`[PACKAGE-MANAGER] pnpm version: ${pnpmVersion.stdout.trim()}`);
        } catch {
          console.log(`[PACKAGE-MANAGER] pnpm not found, trying npm...`);
          try {
            const npmVersion = await execAsync("npm --version");
            console.log(`[PACKAGE-MANAGER] npm version: ${npmVersion.stdout.trim()}`);
            packageManager = "npm";
          } catch {
            throw new Error(
              "Neither pnpm nor npm is available. " +
              "This usually happens because Freelens runs in a sandboxed environment. " +
              "Please disable 'Install from Source' in Extension Manager Settings " +
              "and install from pre-built releases instead."
            );
          }
        }

        // Install dependencies in temp directory
        console.log(`[PACKAGE-MANAGER] Installing dependencies with ${packageManager}...`);
        const installResult = await execAsync(`${packageManager} install`, { cwd: tempDir });
        console.log(`[PACKAGE-MANAGER] Dependencies installed. Output: ${installResult.stdout.substring(0, 200)}`);

        // Build the extension in temp directory
        console.log(`[PACKAGE-MANAGER] Building extension...`);
        const buildCmd = packageManager === "pnpm" ? "pnpm build" : "npm run build";
        const buildResult = await execAsync(buildCmd, { cwd: tempDir });
        console.log(`[PACKAGE-MANAGER] Build complete. Output: ${buildResult.stdout.substring(0, 200)}`);
      } else {
        console.log(`[PACKAGE-MANAGER] Installing from release (already built)`);
      }

      // Move from temp directory to final location
      console.log(`[PACKAGE-MANAGER] Moving extension to final location...`);
      await fs.rename(tempDir, targetDir);
      console.log(`[PACKAGE-MANAGER] Extension moved successfully`);

      console.log(`[PACKAGE-MANAGER] Successfully installed ${extensionName}`);
      console.log(`[PACKAGE-MANAGER] Extension installed to: ${targetDir}`);
      console.log(`[PACKAGE-MANAGER] ⚠️  Restart Freelens to load the extension`);

      return { success: true };
    } catch (error) {
      // Clean up temp file if it exists
      if (tempArchivePath) {
        try {
          await fs.unlink(tempArchivePath);
        } catch {
          // Ignore cleanup errors
        }
      }

      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(`[PACKAGE-MANAGER] Installation failed:`, errorMessage);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Get list of installed extensions with their versions by scanning ~/.freelens/extensions/
   * This matches how Freelens itself detects installed extensions.
   * Freelens scans the directory and reads package.json from each subdirectory.
   */
  async getInstalledExtensions(): Promise<Array<{ name: string; version: string }>> {
    try {
      const extensionsDir = this.getExtensionsDir(); // ~/.freelens/extensions
      const installedExtensions: Array<{ name: string; version: string }> = [];

      // Read all entries in the extensions directory
      const entries = await fs.readdir(extensionsDir, { withFileTypes: true });

      for (const entry of entries) {
        // Skip hidden files/directories
        if (entry.name.startsWith(".")) {
          continue;
        }

        if (entry.isDirectory()) {
          try {
            // Try to read package.json from this directory
            const packageJsonPath = path.join(extensionsDir, entry.name, "package.json");
            const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf-8"));

            // If package.json has a name field, this is a valid extension
            if (packageJson.name) {
              installedExtensions.push({
                name: packageJson.name,
                version: packageJson.version || "unknown",
              });
              console.log(`[PACKAGE-MANAGER] Found installed extension: ${packageJson.name} v${packageJson.version} (${entry.name})`);
            }
          } catch (error) {
            // Skip directories without valid package.json
            console.warn(`[PACKAGE-MANAGER] Skipping directory without valid package.json: ${entry.name}`);
          }
        }
      }

      console.log(`[PACKAGE-MANAGER] Total installed extensions:`, installedExtensions.length);
      return installedExtensions;
    } catch (error) {
      console.error(`[PACKAGE-MANAGER] Could not read extensions directory:`, error);
      return [];
    }
  }

  /**
   * Get the extension-store directory where extension preferences are saved
   */
  private getExtensionStoreDir(): string {
    const extensionsDir = this.getExtensionsDir(); // ~/.freelens/extensions
    const freelensDir = path.dirname(extensionsDir); // ~/.freelens
    const homeDir = path.dirname(freelensDir); // ~

    // Platform-specific Freelens data directory
    if (process.platform === "darwin") {
      return path.join(homeDir, "Library", "Application Support", "Freelens", "extension-store");
    } else if (process.platform === "win32") {
      return path.join(homeDir, "AppData", "Roaming", "Freelens", "extension-store");
    } else {
      // Linux
      return path.join(homeDir, ".config", "Freelens", "extension-store");
    }
  }

  /**
   * Update extension to a newer version
   * This is a convenience method that reinstalls the extension with the new release
   * @param repoUrl - The GitHub repository URL
   * @param repoName - The repository name
   * @param releaseUrl - URL to the new release .tgz file
   * @param allowSourceInstall - Whether to allow building from source
   */
  async updateExtension(
    repoUrl: string,
    repoName: string,
    releaseUrl?: string,
    allowSourceInstall = false,
  ): Promise<{ success: boolean; error?: string; tarballPath?: string }> {
    console.log(`[PACKAGE-MANAGER] Updating extension: ${repoName}`);
    return this.installFromGitHub(repoUrl, repoName, releaseUrl, allowSourceInstall);
  }

  /**
   * Uninstall extension
   * Note: extensionName should be the package name (e.g., @thatcatdev/k-menu)
   * which will be sanitized to the directory name (e.g., thatcatdev--k-menu)
   */
  async uninstall(
    extensionName: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const extensionsDir = this.getExtensionsDir();
      const sanitizedName = this.sanitizeExtensionName(extensionName);
      const targetDir = path.join(extensionsDir, sanitizedName);

      console.log(`[PACKAGE-MANAGER] Uninstalling ${extensionName} from ${targetDir}`);

      // Remove extension directory
      await execAsync(`rm -rf "${targetDir}"`);
      console.log(`[PACKAGE-MANAGER] Extension directory removed`);

      // Remove extension store data (preferences, etc.)
      const extensionStoreDir = this.getExtensionStoreDir();
      const storeDir = path.join(extensionStoreDir, extensionName);
      console.log(`[PACKAGE-MANAGER] Removing extension store from ${storeDir}`);

      try {
        const storeExists = await fs.access(storeDir).then(() => true).catch(() => false);
        if (storeExists) {
          await execAsync(`rm -rf "${storeDir}"`);
          console.log(`[PACKAGE-MANAGER] Extension store removed`);
        } else {
          console.log(`[PACKAGE-MANAGER] No extension store to remove`);
        }
      } catch (error) {
        console.warn(`[PACKAGE-MANAGER] Could not remove extension store:`, error);
        // Don't fail the uninstall if we can't remove the store
      }

      console.log(`[PACKAGE-MANAGER] Successfully uninstalled ${extensionName}`);
      return { success: true };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(`[PACKAGE-MANAGER] Uninstallation failed:`, errorMessage);
      return { success: false, error: errorMessage };
    }
  }
}

export const installService = new InstallService();
