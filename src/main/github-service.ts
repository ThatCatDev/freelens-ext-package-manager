import * as https from "node:https";
import type { PackageRepoEntry, PackageRepoDetail, SearchParams, SearchResult, GitHubRepo } from "../common/types";

export class GitHubService {
  private readonly packageRepoUrl = "https://raw.githubusercontent.com/ThatCatDev/package-repo/main/packages/index.json";
  private readonly packageRepoDetailUrl = "https://raw.githubusercontent.com/ThatCatDev/package-repo/main/packages";

  /**
   * Fetch JSON data from a URL using Node.js https module
   */
  private async fetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
    return new Promise((resolve, reject) => {
      https.get(url, { headers }, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
          return;
        }

        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });

        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (error) {
            reject(error);
          }
        });
      }).on("error", reject);
    });
  }

  /**
   * Convert PackageRepoEntry to GitHubRepo format for compatibility
   */
  private convertToGitHubRepo(entry: PackageRepoEntry): GitHubRepo {
    const [owner] = entry.fullName.split("/");
    // Generate a stable numeric ID from the repo name
    const id = Math.abs(entry.name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0));

    return {
      id,
      name: entry.name,
      full_name: entry.fullName,
      description: entry.description || null,
      html_url: `https://github.com/${entry.fullName}`,
      stargazers_count: entry.stars,
      updated_at: entry.updatedAt,
      owner: {
        login: owner,
        avatar_url: `https://github.com/${owner}.png`,
      },
    };
  }

  async searchExtensions(_params: SearchParams): Promise<SearchResult> {
    console.log("[PACKAGE-MANAGER] Fetching extensions from package-repo");

    try {
      const entries = await this.fetchJson<PackageRepoEntry[]>(this.packageRepoUrl, {
        "User-Agent": "Freelens-Package-Manager",
      });

      console.log("[PACKAGE-MANAGER] Found", entries.length, "repositories");

      // Convert to GitHubRepo format
      const items = entries.map(entry => this.convertToGitHubRepo(entry));

      return {
        items,
        total_count: items.length,
      };
    } catch (error) {
      console.error("[PACKAGE-MANAGER] Package-repo fetch error:", error);
      throw new Error(`Failed to fetch packages: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  async getPackageDetails(packageName: string): Promise<PackageRepoDetail | null> {
    const url = `${this.packageRepoDetailUrl}/${packageName}.json`;

    try {
      const details = await this.fetchJson<PackageRepoDetail>(url, {
        "User-Agent": "Freelens-Package-Manager",
      });

      return details;
    } catch (error) {
      console.error(`[PACKAGE-MANAGER] Failed to fetch details for ${packageName}:`, error);
      return null;
    }
  }
}

export const githubService = new GitHubService();
