import { useState, useEffect } from "react";
import { observer } from "mobx-react";
import { Renderer } from "@freelensapp/extensions";
import { packageStore } from "../../common/package-store";
import { SettingsStore } from "../../common/settings-store";
import { PackageManagerIpcRenderer } from "../index";
import { isUpdateAvailable } from "../../common/version-compare";
import type { ExtensionPackage, PackageRepoDetail } from "../../common/types";

const { Component } = Renderer;

const settingsStore = SettingsStore.getInstanceOrCreate<SettingsStore>();

interface ExtensionDetailProps {
  pkg: ExtensionPackage;
  onClose: () => void;
}

export const ExtensionDetail = observer(({ pkg, onClose }: ExtensionDetailProps) => {
  const [details, setDetails] = useState<PackageRepoDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUninstalling, setIsUninstalling] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);

  useEffect(() => {
    const loadDetails = async () => {
      setIsLoading(true);
      try {
        const packageRepoDetailUrl = `https://raw.githubusercontent.com/ThatCatDev/package-repo/main/packages/${pkg.repo.name}.json`;
        const response = await fetch(packageRepoDetailUrl);

        if (response.ok) {
          const result = await response.json();
          setDetails(result);
        }
      } catch (error) {
        console.error("[EXTENSION-DETAIL] Failed to load package details:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadDetails();
  }, [pkg.repo.name]);

  // Load installed version if extension is installed
  useEffect(() => {
    const loadInstalledVersion = async () => {
      if (!pkg.isInstalled) {
        setInstalledVersion(null);
        return;
      }

      try {
        // Get installed extensions with their versions
        const ipc = PackageManagerIpcRenderer.getInstance();
        const installed = await ipc.getInstalledExtensions();

        // Find this extension in the installed list by matching the package name
        const extensionName = pkg.repo.packageJsonName || pkg.repo.name;
        const installedExt = installed.find(ext => ext.name === extensionName);

        if (installedExt) {
          setInstalledVersion(installedExt.version);
          console.log(`[EXTENSION-DETAIL] Installed version: ${installedExt.version}`);
        } else {
          setInstalledVersion(null);
        }
      } catch (error) {
        console.error("[EXTENSION-DETAIL] Failed to load installed version:", error);
      }
    };

    loadInstalledVersion();
  }, [pkg.isInstalled, pkg.repo.name, pkg.repo.packageJsonName]);
  const handleInstall = async (releaseUrl?: string) => {
    console.log(`[EXTENSION-DETAIL] handleInstall called`);
    console.log(`[EXTENSION-DETAIL]   pkg.repo.html_url: ${pkg.repo.html_url}`);
    console.log(`[EXTENSION-DETAIL]   pkg.repo.name: ${pkg.repo.name}`);
    console.log(`[EXTENSION-DETAIL]   releaseUrl: ${releaseUrl}`);

    packageStore.setInstalling(pkg.repo.id, true);

    try {
      console.log(`[EXTENSION-DETAIL] Getting IPC instance...`);
      const ipc = PackageManagerIpcRenderer.getInstance();
      console.log(`[EXTENSION-DETAIL] IPC instance obtained, calling install...`);

      const installType = releaseUrl ? "latest release" : "source";
      Component.Notifications.info(
        <div>
          <p><strong>Installing {pkg.repo.name}</strong></p>
          <p>Installing from {installType}...</p>
          <p style={{ fontSize: "0.9em", opacity: 0.8 }}>This may take a few minutes while we download, build, and install the extension.</p>
        </div>
      );

      const result = await ipc.install(
        pkg.repo.html_url,
        pkg.repo.name,
        releaseUrl,
        settingsStore.enableInstallFromSource,
      );

      console.log(`[EXTENSION-DETAIL] Install result:`, result);

      if (result.success) {
        console.log(`[EXTENSION-DETAIL] Installation successful`);
        packageStore.setInstalled(pkg.repo.id, true);
        Component.Notifications.ok(
          <div>
            <p><strong>Installation Complete!</strong></p>
            <p>Extension {pkg.repo.name} installed successfully.</p>
            <p style={{ fontSize: "0.9em", opacity: 0.8 }}>Please restart Freelens to load the extension.</p>
          </div>
        );
      } else {
        console.error(`[EXTENSION-DETAIL] Installation failed:`, result.error);
        packageStore.setInstalling(pkg.repo.id, false);
        Component.Notifications.error(
          <div>
            <p><strong>Installation Failed</strong></p>
            <p>{result.error}</p>
          </div>
        );
      }
    } catch (error) {
      console.error(`[EXTENSION-DETAIL] Installation error:`, error);
      packageStore.setInstalling(pkg.repo.id, false);
      const errorMessage =
        error instanceof Error ? error.message : "Installation failed";
      Component.Notifications.error(
        <div>
          <p><strong>Installation Failed</strong></p>
          <p>{errorMessage}</p>
        </div>
      );
    }
  };

  const handleUpdate = async (releaseUrl?: string) => {
    console.log(`[EXTENSION-DETAIL] handleUpdate called`);
    setIsUpdating(true);

    try {
      const ipc = PackageManagerIpcRenderer.getInstance();

      Component.Notifications.info(
        <div>
          <p><strong>Updating {pkg.repo.name}</strong></p>
          <p>Updating to {details?.latestRelease?.tagName || "latest version"}...</p>
          <p style={{ fontSize: "0.9em", opacity: 0.8 }}>This may take a few minutes.</p>
        </div>
      );

      const result = await ipc.update(
        pkg.repo.html_url,
        pkg.repo.name,
        releaseUrl,
        settingsStore.enableInstallFromSource,
      );

      if (result.success) {
        // Update installed version
        if (details?.latestRelease?.tagName) {
          setInstalledVersion(details.latestRelease.tagName);
        }

        Component.Notifications.ok(
          <div>
            <p><strong>Update Complete!</strong></p>
            <p>Extension {pkg.repo.name} has been updated to {details?.latestRelease?.tagName || "latest version"}.</p>
            <p style={{ fontSize: "0.9em", opacity: 0.8 }}>Please restart Freelens to load the updated extension.</p>
          </div>
        );
      } else {
        Component.Notifications.error(
          <div>
            <p><strong>Update Failed</strong></p>
            <p>{result.error}</p>
          </div>
        );
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Update failed";
      Component.Notifications.error(
        <div>
          <p><strong>Update Failed</strong></p>
          <p>{errorMessage}</p>
        </div>
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUninstall = async () => {
    setIsUninstalling(true);

    try {
      // Get the extension name from package.json (use packageJsonName from repo if available)
      const extensionName = pkg.repo.packageJsonName || details?.packageJson?.name || pkg.repo.name;

      Component.Notifications.info(
        <div>
          <p><strong>Uninstalling {extensionName}</strong></p>
          <p>Removing extension files...</p>
        </div>
      );

      const ipc = PackageManagerIpcRenderer.getInstance();
      const result = await ipc.uninstall(extensionName);

      if (result.success) {
        packageStore.setInstalled(pkg.repo.id, false);
        Component.Notifications.ok(
          <div>
            <p><strong>Uninstallation Complete!</strong></p>
            <p>Extension {extensionName} has been removed.</p>
            <p style={{ fontSize: "0.9em", opacity: 0.8 }}>Please restart Freelens to complete the removal.</p>
          </div>
        );
      } else {
        Component.Notifications.error(
          <div>
            <p><strong>Uninstallation Failed</strong></p>
            <p>{result.error}</p>
          </div>
        );
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Uninstallation failed";
      Component.Notifications.error(
        <div>
          <p><strong>Uninstallation Failed</strong></p>
          <p>{errorMessage}</p>
        </div>
      );
    } finally {
      setIsUninstalling(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        width: "500px",
        backgroundColor: "var(--contentColor)",
        borderLeft: "1px solid var(--borderColor)",
        overflowY: "auto",
        padding: "20px",
        zIndex: 1000,
      }}
    >
      <div className="flex align-center" style={{ marginBottom: "20px" }}>
        <h2 style={{ flex: 1, margin: 0 }}>{pkg.repo.name}</h2>
        <Component.Button
          plain
          onClick={onClose}
        >
          ✕
        </Component.Button>
      </div>

      <div style={{ marginBottom: "20px" }}>
        <img
          src={pkg.repo.owner.avatar_url}
          alt={pkg.repo.owner.login}
          style={{ width: "80px", height: "80px", borderRadius: "8px" }}
        />
      </div>

      {isLoading ? (
        <div style={{ textAlign: "center", padding: "40px", color: "var(--textColorSecondary)" }}>
          Loading details...
        </div>
      ) : (
        <>
          <div style={{ marginBottom: "20px" }}>
            <h3 style={{ marginTop: 0 }}>Description</h3>
            <p style={{ color: "var(--textColorSecondary)" }}>
              {details?.description || pkg.repo.description || "No description available"}
            </p>
          </div>

          {details?.packageJson && (
            <div style={{ marginBottom: "20px" }}>
              <h3>Version Information</h3>
              <div style={{ color: "var(--textColorSecondary)", fontSize: "0.9em" }}>
                <div style={{ marginBottom: "8px" }}>
                  <strong>Current Version:</strong> {details.packageJson.version}
                </div>
                {details.packageJson.engines?.freelens && (
                  <div style={{ marginBottom: "8px" }}>
                    <strong>Freelens:</strong> {details.packageJson.engines.freelens}
                  </div>
                )}
                {details.packageJson.engines?.node && (
                  <div style={{ marginBottom: "8px" }}>
                    <strong>Node:</strong> {details.packageJson.engines.node}
                  </div>
                )}
              </div>
            </div>
          )}

          <div style={{ marginBottom: "20px" }}>
            <h3>Details</h3>
            <div style={{ color: "var(--textColorSecondary)", fontSize: "0.9em" }}>
              <div style={{ marginBottom: "8px" }}>
                <strong>Repository:</strong>{" "}
                <a
                  href={pkg.repo.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "var(--colorInfo)" }}
                >
                  {pkg.repo.full_name}
                </a>
              </div>
              <div style={{ marginBottom: "8px" }}>
                <strong>Owner:</strong> {pkg.repo.owner.login}
              </div>
              <div style={{ marginBottom: "8px" }}>
                <strong>Stars:</strong> ⭐ {pkg.repo.stargazers_count}
                {details && details.forks > 0 && ` • Forks: ${details.forks}`}
              </div>
              {details?.language && (
                <div style={{ marginBottom: "8px" }}>
                  <strong>Language:</strong> {details.language}
                </div>
              )}
              {details?.license && (
                <div style={{ marginBottom: "8px" }}>
                  <strong>License:</strong> {details.license}
                </div>
              )}
              <div style={{ marginBottom: "8px" }}>
                <strong>Last Updated:</strong>{" "}
                {new Date(pkg.repo.updated_at).toLocaleDateString()}
              </div>
              {details?.topics && details.topics.length > 0 && (
                <div style={{ marginBottom: "8px" }}>
                  <strong>Topics:</strong>{" "}
                  <div style={{ marginTop: "4px", display: "flex", flexWrap: "wrap", gap: "4px" }}>
                    {details.topics.map((topic) => (
                      <span
                        key={topic}
                        style={{
                          fontSize: "0.8em",
                          padding: "2px 8px",
                          backgroundColor: "var(--halfGray)",
                          borderRadius: "3px",
                        }}
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {details?.latestRelease && (
            <div style={{ marginBottom: "20px" }}>
              <h3>Latest Release</h3>
              <div style={{ color: "var(--textColorSecondary)", fontSize: "0.9em" }}>
                <div style={{ marginBottom: "8px" }}>
                  <strong>{details.latestRelease.tagName}</strong> • {new Date(details.latestRelease.publishedAt).toLocaleDateString()}
                </div>
                {details.latestRelease.assets && details.latestRelease.assets.length > 0 && (
                  <div style={{ marginTop: "8px" }}>
                    <strong>Downloads:</strong>
                    {details.latestRelease.assets.map((asset: any) => (
                      <div key={asset.name} style={{ marginLeft: "10px", marginTop: "4px" }}>
                        <a
                          href={asset.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "var(--colorInfo)" }}
                        >
                          {asset.name}
                        </a>
                        {" "}({(asset.size / 1024).toFixed(0)} KB)
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <div style={{ marginTop: "30px" }}>
        {pkg.isInstalled ? (
          <div className="flex column" style={{ gap: "10px" }}>
            {installedVersion && details?.latestRelease?.tagName &&
             isUpdateAvailable(installedVersion, details.latestRelease.tagName) ? (
              <>
                <div style={{
                  padding: "10px",
                  backgroundColor: "var(--colorInfo)",
                  borderRadius: "4px",
                  color: "white",
                  textAlign: "center",
                  fontSize: "0.9em",
                  marginBottom: "5px"
                }}>
                  Update Available: {installedVersion} → {details.latestRelease.tagName}
                </div>
                {details.latestRelease?.assets?.[0]?.downloadUrl ? (
                  <Component.Button
                    primary
                    label={isUpdating ? "Updating..." : `Update to ${details.latestRelease.tagName}`}
                    onClick={() => handleUpdate(details.latestRelease.assets[0].downloadUrl)}
                    waiting={isUpdating}
                    disabled={isUpdating || isUninstalling}
                  />
                ) : settingsStore.enableInstallFromSource ? (
                  <Component.Button
                    primary
                    label={isUpdating ? "Updating..." : "Update from Source"}
                    onClick={() => handleUpdate()}
                    waiting={isUpdating}
                    disabled={isUpdating || isUninstalling}
                  />
                ) : null}
              </>
            ) : (
              <div style={{ color: "var(--textColorSuccess)", fontSize: "0.9em", textAlign: "center" }}>
                ✓ Installed {installedVersion && `(${installedVersion})`} - Up to date
              </div>
            )}
            <Component.Button
              accent
              label={isUninstalling ? "Uninstalling..." : "Uninstall"}
              onClick={handleUninstall}
              waiting={isUninstalling}
              disabled={isUninstalling || isUpdating}
            />
          </div>
        ) : (
          <div className="flex column" style={{ gap: "10px" }}>
            {details?.latestRelease?.assets?.[0]?.downloadUrl ? (
              <>
                <Component.Button
                  primary
                  label={pkg.isInstalling ? "Installing..." : `Install Latest (${details.latestRelease.tagName})`}
                  onClick={() => handleInstall(details.latestRelease.assets[0].downloadUrl)}
                  waiting={pkg.isInstalling}
                  disabled={pkg.isInstalling}
                />
                {settingsStore.enableInstallFromSource && (
                  <Component.Button
                    plain
                    label={pkg.isInstalling ? "Installing..." : "Install from Source"}
                    onClick={() => handleInstall()}
                    waiting={pkg.isInstalling}
                    disabled={pkg.isInstalling}
                  />
                )}
              </>
            ) : settingsStore.enableInstallFromSource ? (
              <Component.Button
                primary
                label={pkg.isInstalling ? "Installing..." : "Install from Source"}
                onClick={() => handleInstall()}
                waiting={pkg.isInstalling}
                disabled={pkg.isInstalling}
              />
            ) : (
              <div style={{ textAlign: "center", padding: "20px", color: "var(--textColorSecondary)" }}>
                <p>No pre-built release available.</p>
                <p style={{ fontSize: "0.9em", marginTop: "10px" }}>
                  To install from source, enable "Install from Source" in Extension Manager Settings.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "var(--halfGray)", borderRadius: "4px" }}>
        <p style={{ margin: 0, fontSize: "0.85em", color: "var(--textColorSecondary)" }}>
          After installing or uninstalling, restart Freelens to apply changes.
        </p>
      </div>
    </div>
  );
});
