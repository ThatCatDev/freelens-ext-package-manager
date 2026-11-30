import * as path from "node:path";
import { Main } from "@freelensapp/extensions";
import { app } from "electron";
import { SettingsStore } from "../common/settings-store";
import { InstallService } from "./install-service";

class PackageManagerIpcMain extends Main.Ipc {}

export default class PackageManagerMain extends Main.LensExtension {
  async onActivate() {
    await SettingsStore.getInstanceOrCreate().loadExtension(this);

    const userDataDirectory = app.getPath("userData");
    const installService = new InstallService({
      extensionsRoot: path.join(userDataDirectory, "extensions"),
      userDataDirectory,
      tempDirectory: app.getPath("temp"),
      fetch: Main.Util.fetch,
    });

    const ipc = PackageManagerIpcMain.createInstance(this);

    ipc.handle("install", (_event, repoUrl: string, releaseUrl?: string, allowSourceInstall = false) =>
      installService.install(repoUrl, releaseUrl, allowSourceInstall),
    );
    ipc.handle("update", (_event, repoUrl: string, releaseUrl?: string, allowSourceInstall = false) =>
      installService.install(repoUrl, releaseUrl, allowSourceInstall),
    );
    ipc.handle("uninstall", (_event, name: string) => installService.uninstall(name));
    ipc.handle("get-installed", () => installService.getInstalledExtensions());
  }

  async onDeactivate() {
    // A reload of the extension creates both singletons again.
    PackageManagerIpcMain.resetInstance();
    SettingsStore.resetInstance();
  }
}
