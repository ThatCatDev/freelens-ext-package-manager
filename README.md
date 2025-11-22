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

## Documentation

- [Publishing Your Extension](docs/publishing.md) - Learn how to get your extension listed in the package manager

## Requirements

- Freelens >= 1.6.0

## Install

### From Release

Download the latest `package-manager-{version}.tgz` file from the [Releases page](../../releases).

In Freelens:
1. Open Extensions (`Ctrl+Shift+E` / `Cmd+Shift+E`)
2. Drag and drop the `.tgz` file into the Freelens window, or click to browse and select the file
3. The extension will load and appear in the list of enabled extensions

### From Source

See "Build from the source" section below to build and install this extension locally.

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
