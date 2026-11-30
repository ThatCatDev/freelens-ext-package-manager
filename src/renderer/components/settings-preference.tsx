/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { SettingsStore } from "../../common/settings-store";

const { Component } = Renderer;

const settingsStore = SettingsStore.getInstanceOrCreate<SettingsStore>();

export const SettingsPreference = observer(() => {
  return (
    <div style={{ padding: "20px 0" }}>
      <Component.Checkbox
        label="Enable Install from Source (Experimental)"
        value={settingsStore.enableInstallFromSource}
        onChange={(value) => {
          settingsStore.enableInstallFromSource = value;
        }}
      />
      <div
        style={{
          marginTop: "10px",
          marginLeft: "24px",
          color: "var(--textColorSecondary)",
          fontSize: "0.9em",
        }}
      >
        <p style={{ margin: "5px 0" }}>
          When enabled, you can install extensions directly from their GitHub source code.
        </p>
        <p style={{ margin: "5px 0" }}>
          <strong>Requirements:</strong> This feature requires pnpm or npm to be available in your PATH.
        </p>
        <p style={{ margin: "5px 0" }}>
          <strong>Note:</strong> Installing from source builds the extension on your machine, which may take several
          minutes. Most users should install from pre-built releases instead.
        </p>
        <p style={{ margin: "5px 0", color: "var(--colorWarning)" }}>
          ⚠️ This feature may not work in sandboxed Electron environments. If installation fails, disable this option and
          install from releases only.
        </p>
      </div>
    </div>
  );
});
