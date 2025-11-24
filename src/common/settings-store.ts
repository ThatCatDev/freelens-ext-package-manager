/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Common } from "@freelensapp/extensions";
import { makeObservable, observable } from "mobx";

export interface PackageManagerSettings {
  enableInstallFromSource: boolean;
}

export class SettingsStore extends Common.Store.ExtensionStore<PackageManagerSettings> {
  @observable accessor enableInstallFromSource = false;

  constructor() {
    super({
      configName: "package-manager-settings",
      defaults: {
        enableInstallFromSource: false,
      },
    });
    console.log("[PACKAGE-MANAGER-SETTINGS-STORE] constructor");
    makeObservable(this);
  }

  // Called when loading persisted data
  fromStore({ enableInstallFromSource }: PackageManagerSettings): void {
    console.log(`[PACKAGE-MANAGER-SETTINGS-STORE] Loading: enableInstallFromSource=${enableInstallFromSource}`);
    this.enableInstallFromSource = enableInstallFromSource;
  }

  // Called when saving data
  toJSON(): PackageManagerSettings {
    const { enableInstallFromSource } = this;
    console.log(`[PACKAGE-MANAGER-SETTINGS-STORE] Saving: enableInstallFromSource=${enableInstallFromSource}`);
    return {
      enableInstallFromSource,
    };
  }
}
