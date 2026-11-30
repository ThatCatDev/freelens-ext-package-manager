import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useState } from "react";
import { packageStore } from "../../common/package-store";
import { PackageManagerIpcRenderer } from "../index";
import { ExtensionDetail } from "./extension-detail";

import type { SearchResult } from "../../common/types";

const { Component } = Renderer;

export const PackageManagerPage = observer(() => {
  const [hasLoaded, setHasLoaded] = useState(false);

  // Load all extensions on mount
  useEffect(() => {
    const loadExtensions = async () => {
      packageStore.setSearching(true);
      packageStore.setSearchError(null);

      try {
        const packageRepoUrl = "https://raw.githubusercontent.com/ThatCatDev/package-repo/main/packages/index.json";

        const response = await fetch(packageRepoUrl, { cache: "no-cache" });
        if (!response.ok) {
          throw new Error(`Failed to fetch packages: ${response.statusText}`);
        }

        const entries = await response.json();

        // Get installed extensions from lens-extensions.json
        const ipc = PackageManagerIpcRenderer.getInstance();
        const installedExtensions = await ipc.getInstalledExtensions();
        console.log("[PACKAGE-MANAGER-PAGE] Installed extensions:", installedExtensions);

        // Map entries to our internal format
        // The index.json now includes:
        // - name: package.json name (e.g., @thatcatdev/k-menu)
        // - repoName: GitHub repo name (e.g., freelens-ext-k-menu)
        // - fullName: owner/repo (e.g., ThatCatDev/freelens-ext-k-menu)
        const items = entries.map((entry: any) => {
          const [owner] = entry.fullName.split("/");
          const id = Math.abs(entry.name.split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0));

          return {
            id,
            name: entry.repoName, // GitHub repo name for display
            packageJsonName: entry.name, // Package.json name for matching installed extensions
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
        });

        // Convert to the format we expect
        const result: SearchResult = {
          items,
          total_count: entries.length,
        };

        // Pass the installed extensions list directly (these are packageJson names like @thatcatdev/k-menu)
        packageStore.setSearchResults(result, installedExtensions);
        setHasLoaded(true);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Failed to load extensions";
        packageStore.setSearchError(errorMessage);
        setHasLoaded(true);
      } finally {
        packageStore.setSearching(false);
      }
    };

    if (!hasLoaded) {
      loadExtensions();
    }
  }, [hasLoaded]);

  return (
    <div className="PackageManager" style={{ display: "flex", flexDirection: "column", padding: "20px", gap: "20px" }}>
      <h2>Freelens Extension Manager</h2>

      <div className="search-section" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <Component.Input
          theme="round-black"
          placeholder="Filter extensions... (e.g., flux, ai, k-menu)"
          value={packageStore.filterQuery}
          onChange={(value) => packageStore.setFilterQuery(value)}
          disabled={packageStore.isSearching}
        />

        {packageStore.searchError && (
          <div style={{ color: "var(--colorError)" }}>Error: {packageStore.searchError}</div>
        )}

        <div style={{ color: "var(--textColorSecondary)", fontSize: "0.9em" }}>
          {packageStore.isSearching && "Loading extensions..."}
          {!packageStore.isSearching &&
            packageStore.packages.length > 0 &&
            `Showing ${packageStore.packages.length} of ${packageStore.totalCount} extension${packageStore.totalCount !== 1 ? "s" : ""}`}
        </div>
      </div>

      {packageStore.isSearching && (
        <div style={{ textAlign: "center", padding: "40px", color: "var(--textColorSecondary)" }}>
          Loading extensions...
        </div>
      )}

      {!packageStore.isSearching && packageStore.packages.length > 0 && (
        <>
          <div className="extensions-list" style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            {packageStore.paginatedPackages.map((pkg) => (
              <div
                key={pkg.repo.id}
                className="extension-item"
                style={{
                  border: "1px solid var(--borderColor)",
                  borderRadius: "4px",
                  padding: "15px",
                  cursor: "pointer",
                }}
                onClick={() => packageStore.setSelectedPackage(pkg)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <img
                    src={pkg.repo.owner.avatar_url}
                    alt={pkg.repo.owner.login}
                    style={{ width: "40px", height: "40px", borderRadius: "50%" }}
                  />
                  <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                    <div style={{ fontWeight: "bold" }}>{pkg.repo.name}</div>
                    <div style={{ color: "var(--textColorSecondary)", fontSize: "0.9em" }}>
                      {pkg.repo.description || "No description"}
                    </div>
                    <div style={{ color: "var(--textColorSecondary)", fontSize: "0.85em", marginTop: "5px" }}>
                      ⭐ {pkg.repo.stargazers_count} • Updated {new Date(pkg.repo.updated_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div>
                    {pkg.isInstalled ? (
                      <div style={{ color: "var(--textColorSuccess)", fontSize: "0.9em" }}>✓ Installed</div>
                    ) : (
                      <div style={{ color: "var(--textColorSecondary)", fontSize: "0.9em" }}>Click for details</div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {packageStore.totalPages > 1 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                marginTop: "20px",
              }}
            >
              <Component.Button
                plain
                label="Previous"
                onClick={() => packageStore.setCurrentPage(packageStore.currentPage - 1)}
                disabled={packageStore.currentPage === 1}
              />
              <div style={{ color: "var(--textColorSecondary)" }}>
                Page {packageStore.currentPage} of {packageStore.totalPages}
              </div>
              <Component.Button
                plain
                label="Next"
                onClick={() => packageStore.setCurrentPage(packageStore.currentPage + 1)}
                disabled={packageStore.currentPage === packageStore.totalPages}
              />
            </div>
          )}
        </>
      )}

      {!packageStore.isSearching && packageStore.packages.length === 0 && hasLoaded && (
        <div style={{ textAlign: "center", padding: "40px", color: "var(--textColorSecondary)" }}>
          {packageStore.filterQuery
            ? `No extensions found matching "${packageStore.filterQuery}"`
            : "No extensions found"}
        </div>
      )}

      {packageStore.selectedPackage && (
        <ExtensionDetail pkg={packageStore.selectedPackage} onClose={() => packageStore.setSelectedPackage(null)} />
      )}
    </div>
  );
});
