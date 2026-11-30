# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Freelens extension that lists Freelens extensions from the
[package-repo](https://github.com/ThatCatDev/package-repo) index and installs,
updates and uninstalls them from their GitHub releases (or builds them from
source, when the user allows it).

It targets **Freelens v2** (`engines.freelens: ^2.0.0`). The v2 extension API
is not compatible with v1; the build, TypeScript layout and tests follow
[freelens-example-extension](https://github.com/freelensapp/freelens-example-extension),
the reference template, and its `AGENTS.md`. The normative API documents are
[`api.md`](https://github.com/freelensapp/freelens/blob/main/docs/extensions/api.md)
and the
[migration guide](https://github.com/freelensapp/freelens/blob/main/docs/extensions/migrating-from-v1.md).

## Commands

```bash
pnpm install
pnpm type:check   # one tsc program per runtime: src/main (Node), src/renderer (DOM), tests, tooling
pnpm build        # vite build (renderer) && vite build --mode main  → dist/
pnpm test:unit    # vitest
pnpm lint:check   # biome
pnpm knip:check   # unused files and dependencies
pnpm dev          # watch both entries; install this directory in Freelens to load it
pnpm pack         # tarball for distribution
```

## Development loop

In Freelens 2.x open the Extensions page and install this checkout's
directory. Freelens registers it in place as a development install, and
reloads it whenever `pnpm dev` rewrites `dist/main.js` or `dist/renderer.js`.
No symlinks or restarts are needed.

## Architecture

- `src/main/` — the main process (Node + Electron). `index.ts` registers the
  IPC handlers; `install-service.ts` downloads, verifies, unpacks and places
  extensions; `install-layout.ts` holds the path rules.
- `src/renderer/` — the UI (browser only: no Node or Electron, no `require`).
  `index.tsx` registers two `appPreferences` entries and the renderer `Ipc`.
- `src/common/` — code both processes bundle: types, the settings
  `ExtensionStore`, the package list store, version and compatibility helpers.

### How installs work on Freelens v2

The host's own installer is not exposed to extensions. Its discovery, however,
adopts any build it finds at

```text
<userData>/extensions/<sanitized-name>/<version>-<sha256[0:8]>/package.json
```

so the main process extracts the release there. Rules that follow from the
host's discovery code:

- Remove the old `<sanitized-name>/` directory before moving a new build in:
  the host prefers the build it has a record of, so a new build next to a
  recorded one would be ignored.
- An adopted build is recorded as **unverified**, so a fresh install is
  disabled until the user enables it on the Extensions page. The enabled state
  is kept by extension name, so updating an enabled extension keeps it enabled.
- If the release publishes a `<tarball>.sha256` sidecar, the download is
  checked against it and refused on a mismatch.
- HTTP from main goes through `Main.Util.fetch` (the host's proxy- and
  CA-aware client); the renderer uses the global `fetch`.

### Rules that fail silently

- React, ReactDOM, mobx and mobx-react come from the host
  (`build/vite-plugin-host-modules.mjs`); never bundle a copy.
- mobx 7 needs standard decorators: `@observable accessor x`, and no
  `makeObservable(this)` in a class that uses decorators.
- Every preference/page registration is wrapped with the error boundaries of
  `src/renderer/components/error-boundary.tsx`.
- Singletons (`Ipc`, `ExtensionStore`) are reset in `onDeactivate`, because a
  reload of the extension creates them again.
