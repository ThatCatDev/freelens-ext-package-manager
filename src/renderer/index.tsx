/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Renderer } from "@freelensapp/extensions";
import { SettingsStore } from "../common/settings-store";
import { withPreferenceErrorBoundary } from "./components/error-boundary";
import { PackageManagerPage } from "./components/package-manager-page";
import { SettingsPreference } from "./components/settings-preference";

import type { InstalledExtensionInfo, InstallResult } from "../common/types";

export class PackageManagerIpcRenderer extends Renderer.Ipc {
  /**
   * Installs an extension from a release tarball, or from source when there is
   * none and source installs are allowed.
   */
  install(repoUrl: string, releaseUrl?: string, allowSourceInstall?: boolean): Promise<InstallResult> {
    return this.invoke("install", repoUrl, releaseUrl, allowSourceInstall);
  }

  /** Replaces the installed build of an extension with a newer one. */
  update(repoUrl: string, releaseUrl?: string, allowSourceInstall?: boolean): Promise<InstallResult> {
    return this.invoke("update", repoUrl, releaseUrl, allowSourceInstall);
  }

  /** Removes an extension by its package name, e.g. "@thatcatdev/k-menu". */
  uninstall(name: string): Promise<InstallResult> {
    return this.invoke("uninstall", name);
  }

  /** The extensions installed below Freelens' extensions directory. */
  getInstalledExtensions(): Promise<InstalledExtensionInfo[]> {
    return this.invoke("get-installed");
  }
}

export default class PackageManagerRenderer extends Renderer.LensExtension {
  async onActivate() {
    SettingsStore.getInstanceOrCreate().loadExtension(this);
    PackageManagerIpcRenderer.createInstance(this);
  }

  async onDeactivate() {
    // A reload of the extension creates both singletons again.
    PackageManagerIpcRenderer.resetInstance();
    SettingsStore.resetInstance();
  }

  appPreferences: Renderer.LensExtension["appPreferences"] = [
    {
      title: "Extension Manager",
      components: {
        Hint: () => <>Search and install Freelens extensions from GitHub</>,
        Input: () => <PackageManagerPage />,
      },
    },
    {
      title: "Extension Manager Settings",
      components: {
        Hint: () => <>Configure package manager options</>,
        Input: () => <SettingsPreference />,
      },
    },
  ].map((registration) => withPreferenceErrorBoundary(this, registration));
}
