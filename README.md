# Package Manager

A Freelens extension for package management.

## Screenshots

### Package Manager List

![Package Manager List](./assets/package-manager-list.png)

### Package Details

![Package Details](./assets/package-manager-detail.png)

## Features

- Browse and manage Freelens extensions
- View extension details including version information, repository, and dependencies
- Install and uninstall extensions directly from the UI
- Install from pre-built releases (recommended)
- Optional: Install from source code (requires pnpm/npm, experimental)

## Documentation

- [Publishing Your Extension](docs/publishing.md) - Learn how to get your extension listed in the package manager

## Requirements

- Freelens >= 2.0.0. Freelens 2 changed the extension API, so version 1.x of
  this extension is for Freelens 1.x only.

## Install

### From Release (Recommended)

In Freelens, open Extensions (`Ctrl+Shift+E` / `Cmd+Shift+E`) and paste the
URL of the latest `package-manager-{version}.tgz` from the
[Releases page](../../releases), or download it and drop the file into the
window. The release publishes a `.tgz.sha256` checksum next to the tarball, so
Freelens verifies the download and enables the extension at once.

### From Source

See "Build from the source" section below to build and install this extension locally.

## Using the Extension

Once installed, the Package Manager extension adds two new sections to Freelens Preferences:

1. **Extension Manager**: Browse and install Freelens extensions from GitHub
2. **Extension Manager Settings**: Configure installation options

### Installing Extensions

By default, extensions can only be installed from **pre-built releases** (`.tgz` files). If the release publishes a
`.tgz.sha256` checksum next to the tarball, the download is checked against it and refused when it does not match.

Freelens picks up an installed, updated or removed extension by itself; no restart is needed. Freelens 2 does not
let one extension install another as verified, so **a newly installed extension shows as disabled until you enable
it on the Extensions page**. An update keeps the enabled state of the version it replaces.

The details panel warns when the published release is built for another Freelens version (for example an extension
still on `engines.freelens: ^1.x`): Freelens 2 does not load those.

Installing from pre-built releases is the recommended approach as it:

- Works in all environments (including sandboxed Electron)
- Doesn't require build tools
- Is faster (no compilation needed)

### Installing from Source (Optional, Experimental)

If an extension doesn't have a pre-built release, you can optionally enable "Install from Source":

1. Open Freelens Preferences
2. Navigate to **Extension Manager Settings**
3. Enable "Install from Source (Experimental)"

**Requirements:**

- `pnpm` or `npm` must be available in your system PATH
- May not work in sandboxed Electron environments
- Installation takes longer as it builds the extension from source

**Note:** If you're on Windows and encounter errors about missing pnpm/npm even though they're installed, this is likely due to Electron's sandbox preventing access to system binaries. In this case, disable the option and use pre-built releases only.

## Build from the source

You can build the extension using this repository.

### Prerequisites

Use [mise-en-place](https://mise.jdx.dev/) to install the pinned Node.js and pnpm (see `mise.toml`), or install
Node.js from `.nvmrc` and pnpm yourself:

```sh
mise install
```

### Build extension

```sh
pnpm i
pnpm build
pnpm pack
```

`pnpm build` writes `dist/main.js`, `dist/renderer.js` and `dist/renderer.css`; `pnpm pack` makes the tarball in the
current directory, which you can install from the Extensions page.

### Development loop

In Freelens, install this checkout's **directory** from the Extensions page. Freelens registers it in place as a
development install. Then run:

```sh
pnpm dev
```

Every rebuild reloads the extension in Freelens; there is nothing to restart.

### Check code statically

```sh
pnpm lint:check
```

or

```sh
pnpm trunk:check
```

and

```sh
pnpm type:check
pnpm test:unit
pnpm build
pnpm knip:check
```

### Testing the extension with unpublished Freelens

In Freelens working repository:

```sh
rm -f *.tgz
pnpm i
pnpm build
pnpm pack -r
```

then for extension:

```sh
echo "overrides:" >> pnpm-workspace.yaml
for i in ../freelens/*.tgz; do
  name=$(tar zxOf $i package/package.json | jq -r .name)
  echo "  \"$name\": $i" >> pnpm-workspace.yaml
done

pnpm clean:node_modules
pnpm build
```

## License

Copyright (c) 2025 Freelens Authors.

[MIT License](https://opensource.org/licenses/MIT)
