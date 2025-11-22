/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Renderer } from "@freelensapp/extensions";
import { PackageManagerPage } from "./components/package-manager-page";

export class PackageManagerIpcRenderer extends Renderer.Ipc {
  constructor(extension: Renderer.LensExtension) {
    super(extension);
  }

  /**
   * Install extension from GitHub repository or release
   */
  async install(repoUrl: string, repoName: string, releaseUrl?: string): Promise<{ success: boolean; error?: string; tarballPath?: string }> {
    return this.invoke("install", repoUrl, repoName, releaseUrl);
  }

  /**
   * Uninstall extension
   */
  async uninstall(repoName: string): Promise<{ success: boolean; error?: string }> {
    return this.invoke("uninstall", repoName);
  }

  /**
   * Get list of installed extension names
   */
  async getInstalledExtensions(): Promise<string[]> {
    return this.invoke("get-installed");
  }
}

export default class PackageManagerRenderer extends Renderer.LensExtension {
  async onActivate() {
    console.log("[PACKAGE-MANAGER] Renderer process activated");

    // Create IPC instance for communication with main process
    const ipc = PackageManagerIpcRenderer.createInstance(this);

    // Listen for tarball-ready broadcast from main process
    ipc.listen("tarball-ready", (_event, tarballPath: string) => {
      console.log("[PACKAGE-MANAGER] Tarball ready at:", tarballPath);

      // Navigate to extensions page
      Renderer.Navigation.navigate("/extensions");

      // Dispatch a custom event with the tarball path that Freelens can pick up
      setTimeout(() => {
        const customEvent = new CustomEvent("freelens-install-extension", {
          detail: { path: tarballPath },
          bubbles: true,
        });
        document.dispatchEvent(customEvent);

        // Also show notification with instructions
        Renderer.Component.Notifications.ok(
          <>
            <p><strong>Extension tarball ready!</strong></p>
            <p>File: {tarballPath.split('/').pop()}</p>
            <p>Click the "Browse" button (folder icon) next to the install input and select the file from your Downloads folder.</p>
          </>,
        );
      }, 500);
    });
  }

  async onDeactivate() {
    console.log("[PACKAGE-MANAGER] Renderer process deactivated");
  }

  appPreferences = [
    {
      title: "Extension Manager",
      components: {
        Hint: () => <>Search and install Freelens extensions from GitHub</>,
        Input: () => <PackageManagerPage />,
      },
    },
  ];
}
