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

- Freelens >= 1.6.0

## Install

### From Release (Recommended)

Download the latest `package-manager-{version}.tgz` file from the [Releases page](../../releases).

In Freelens:
1. Open Extensions (`Ctrl+Shift+E` / `Cmd+Shift+E`)
2. Drag and drop the `.tgz` file into the Freelens window, or click to browse and select the file
3. The extension will load and appear in the list of enabled extensions

### From Source

See "Build from the source" section below to build and install this extension locally.

## Using the Extension

Once installed, the Package Manager extension adds two new sections to Freelens Preferences:

1. **Extension Manager**: Browse and install Freelens extensions from GitHub
2. **Extension Manager Settings**: Configure installation options

### Installing Extensions

By default, extensions can only be installed from **pre-built releases** (`.tgz` files). This is the recommended approach as it:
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

Use [NVM](https://github.com/nvm-sh/nvm) or
[mise-en-place](https://mise.jdx.dev/) or
[windows-nvm](https://github.com/coreybutler/nvm-windows) to install the
required Node.js version.

From the root of this repository:

```sh
nvm install
# or
mise install
# or
winget install CoreyButler.NVMforWindows
nvm install 22.16.0
nvm use 22.16.0
```

Install Pnpm:

```sh
corepack install
# or
curl -fsSL https://get.pnpm.io/install.sh | sh -
# or
winget install pnpm.pnpm
```

### Build extension

Install dependencies:

```sh
pnpm i
```

For production release (optimized bundle):

```sh
pnpm build:production
pnpm pack
```

For development/testing (preserves module structure):

```sh
pnpm build
pnpm pack
```

Quick development build script (bumps prerelease version):

```sh
pnpm pack:dev
```

### Install built extension

The tarball for the extension will be placed in the current directory. In
Freelens, navigate to the Extensions list and provide the path to the tarball
to be loaded, or drag and drop the extension tarball into the Freelens window.
After loading for a moment, the extension should appear in the list of enabled
extensions.

Alternatively, use the automated install script:

```sh
pnpm install:freelens
```

For active development with auto-rebuild:

```sh
pnpm dev
```

This creates a symlink to Freelens and watches for changes. Restart Freelens (`Cmd+R` / `Ctrl+R`) after each rebuild.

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
