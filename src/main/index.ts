import { Main } from "@freelensapp/extensions";
import { installService } from "./install-service";
import { SettingsStore } from "../common/settings-store";

class PackageManagerIpcMain extends Main.Ipc {
  constructor(extension: Main.LensExtension) {
    super(extension);
    console.log("[PACKAGE-MANAGER-IPC] Constructor called");
  }
}

export default class PackageManagerMain extends Main.LensExtension {
  async onActivate() {
    console.log("[PACKAGE-MANAGER] Main process activated");
    console.log("[PACKAGE-MANAGER] Extension ID:", this.id);
    console.log("[PACKAGE-MANAGER] Extension name:", this.name);

    // Load settings store
    await SettingsStore.getInstanceOrCreate().loadExtension(this);
    console.log("[PACKAGE-MANAGER] Settings store loaded");

    // Create IPC instance
    PackageManagerIpcMain.createInstance(this);
    console.log("[PACKAGE-MANAGER] IPC instance created");

    // Register IPC handlers using getInstance().handle()
    const ipc = PackageManagerIpcMain.getInstance();

    ipc.handle(
      "install",
      async (_, repoUrl: string, repoName: string, releaseUrl?: string, allowSourceInstall = false) => {
        console.log("[PACKAGE-MANAGER-IPC] Install handler called", { repoUrl, repoName, releaseUrl, allowSourceInstall });
        try {
          const result = await installService.installFromGitHub(repoUrl, repoName, releaseUrl, allowSourceInstall);

          // If tarball was created, broadcast event to renderer
          if (result.success && result.tarballPath) {
            console.log("[PACKAGE-MANAGER-IPC] Broadcasting tarball-ready event");
            ipc.broadcast("tarball-ready", result.tarballPath);
          }

          return result;
        } catch (error) {
          console.error("[PACKAGE-MANAGER] Install error:", error);
          throw error;
        }
      },
    );

    ipc.handle(
      "uninstall",
      async (_, repoName: string) => {
        console.log("[PACKAGE-MANAGER-IPC] Uninstall handler called", { repoName });
        try {
          return await installService.uninstall(repoName);
        } catch (error) {
          console.error("[PACKAGE-MANAGER] Uninstall error:", error);
          throw error;
        }
      },
    );

    ipc.handle(
      "get-installed",
      async () => {
        console.log("[PACKAGE-MANAGER-IPC] Get installed handler called");
        try {
          return await installService.getInstalledExtensions();
        } catch (error) {
          console.error("[PACKAGE-MANAGER] Get installed error:", error);
          throw error;
        }
      },
    );

    ipc.handle(
      "update",
      async (_, repoUrl: string, repoName: string, releaseUrl?: string, allowSourceInstall = false) => {
        console.log("[PACKAGE-MANAGER-IPC] Update handler called", { repoUrl, repoName, releaseUrl, allowSourceInstall });
        try {
          const result = await installService.updateExtension(repoUrl, repoName, releaseUrl, allowSourceInstall);

          // If tarball was created, broadcast event to renderer
          if (result.success && result.tarballPath) {
            console.log("[PACKAGE-MANAGER-IPC] Broadcasting tarball-ready event");
            ipc.broadcast("tarball-ready", result.tarballPath);
          }

          return result;
        } catch (error) {
          console.error("[PACKAGE-MANAGER] Update error:", error);
          throw error;
        }
      },
    );

    console.log("[PACKAGE-MANAGER] IPC handlers registered successfully");
  }

  async onDeactivate() {
    console.log("[PACKAGE-MANAGER] Main process deactivated");
    // Reset store instance
    SettingsStore.resetInstance();
    // IPC handlers are automatically cleaned up by Freelens
  }
}
