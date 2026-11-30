# Publishing Your Extension to the Package Manager

This guide explains how to get your Freelens extension listed in the package manager so users can discover and install it.

## Quick Start

Your extension will be **automatically discovered** if your GitHub repository name contains both:

- `freelens` (case-insensitive)
- `ext` (case-insensitive)

The registry scans GitHub every 5 minutes and automatically indexes matching repositories.

## Requirements

### 1. Repository Naming

Your GitHub repository name must contain **both** `freelens` and `ext`:

**Valid names:**

- `freelens-ext-kubernetes`
- `my-freelens-ext`
- `awesome-ext-for-freelens`
- `freelens-metrics-ext`

**Invalid names:**

- `my-freelens-plugin` ❌ (missing "ext")
- `kubernetes-ext` ❌ (missing "freelens")

### 2. Repository Structure

Your repository should include:

- `package.json` in the root or main directory
- GitHub releases with version tags (recommended)
- `.tgz` distribution files attached to releases (recommended)

### 3. Recommended package.json

Include these fields for better display in the package manager:

```json
{
  "name": "freelens-ext-yourname",
  "version": "1.0.0",
  "description": "Clear description of what your extension does",
  "keywords": ["freelens", "extension", "kubernetes"],
  "homepage": "https://github.com/yourusername/freelens-ext-yourname",
  "repository": {
    "type": "git",
    "url": "https://github.com/yourusername/freelens-ext-yourname"
  },
  "license": "MIT",
  "author": {
    "name": "Your Name",
    "email": "your.email@example.com"
  },
  "engines": {
    "freelens": "^2.0.0"
  }
}
```

Freelens 2 refuses an extension whose `engines.freelens` range does not admit the running version, so an extension
published for `^1.x` does not load there and the package manager warns about it. See the
[migration guide](https://github.com/freelensapp/freelens/blob/main/docs/extensions/migrating-from-v1.md) for porting
a v1 extension.

## Publishing Options

### Option 1: Automatic Discovery (Recommended)

1. Create your GitHub repository with a valid name
2. Push your extension code with `package.json`
3. Wait up to 5 minutes for automatic discovery
4. Your extension appears in the package manager!

**No action needed** - the registry automatically:

- Scans GitHub for repositories matching the naming pattern
- Fetches your repository metadata
- Extracts information from your `package.json`
- Lists all your releases and tags
- Indexes `.tgz` files from releases

### Option 2: Manual Registration (Immediate)

For immediate registration without waiting for the automatic scan:

```bash
curl -X POST https://freelens-registry-api.workers.dev/register \
  -H "Content-Type: application/json" \
  -d '{"repo": "yourusername/freelens-ext-yourname"}'
```

The API validates:

- Repository exists on GitHub
- Name contains both "freelens" and "ext"
- Returns immediate confirmation

After registration, the registry updates within a few minutes.

## Creating Releases

To provide downloadable packages for users:

### 1. Build Your Extension

```bash
pnpm build
pnpm pack
sha256sum yourname-1.0.0.tgz > yourname-1.0.0.tgz.sha256
```

This creates a `yourname-{version}.tgz` file and its checksum. Attach both to the release: the package manager and
Freelens itself check the download against the `.tgz.sha256` sidecar.

### 2. Create a Git Tag

```bash
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```

### 3. Create GitHub Release

**Via GitHub CLI:**

```bash
gh release create v1.0.0 \
  --title "v1.0.0" \
  --notes "Release notes here" \
  yourname-1.0.0.tgz yourname-1.0.0.tgz.sha256
```

**Via GitHub Web UI:**

1. Go to your repository's Releases page
2. Click "Draft a new release"
3. Select your tag (v1.0.0)
4. Add release notes
5. Attach the `.tgz` file and its `.tgz.sha256` checksum
6. Click "Publish release"

### 4. Automated Releases (Recommended)

Use semantic-release to automate versioning and releases:

**.releaserc.json:**

```json
{
  "branches": ["main"],
  "plugins": [
    "@semantic-release/commit-analyzer",
    "@semantic-release/release-notes-generator",
    "@semantic-release/changelog",
    [
      "@semantic-release/npm",
      {
        "npmPublish": false,
        "tarballDir": "release"
      }
    ],
    [
      "@semantic-release/exec",
      {
        "prepareCmd": "cd release && for f in *.tgz; do sha256sum \"$f\" > \"$f.sha256\"; done"
      }
    ],
    [
      "@semantic-release/git",
      {
        "assets": ["package.json", "CHANGELOG.md"],
        "message": "chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}"
      }
    ],
    [
      "@semantic-release/github",
      {
        "assets": ["release/*.tgz", "release/*.tgz.sha256"]
      }
    ]
  ]
}
```

Run `pnpm build` in CI before `semantic-release`, so that the packed tarball contains the build.

## What Gets Indexed

The package registry collects:

### Repository Information

- Name, description, homepage
- Stars, forks, language
- Topics/tags
- License
- Owner information
- Created/updated/pushed timestamps

### Package Metadata

- Full `package.json` contents
- All releases and tags
- Version history
- Latest stable release
- Distribution files (`.tgz`, `.tar.gz`)

### Example Package Entry

```json
{
  "name": "freelens-ext-example",
  "fullName": "yourusername/freelens-ext-example",
  "description": "Example Freelens extension",
  "homepage": "https://example.com",
  "stars": 10,
  "forks": 2,
  "language": "TypeScript",
  "license": "MIT",
  "latestRelease": {
    "version": "v1.0.0",
    "tarFiles": ["freelens-ext-example-1.0.0.tgz"]
  },
  "hasTarFiles": true,
  "totalReleases": 5
}
```

## Best Practices

### 1. Repository Setup

- ✅ Use a descriptive repository name
- ✅ Add a clear description in GitHub repo settings
- ✅ Include topics: `freelens`, `extension`, `kubernetes`
- ✅ Add a comprehensive README
- ✅ Include a LICENSE file

### 2. Package Quality

- ✅ Follow semantic versioning (1.0.0, 1.1.0, 2.0.0)
- ✅ Include release notes for each version
- ✅ Test extensions before releasing
- ✅ Keep `package.json` fields up to date

### 3. Distribution

- ✅ Always attach `.tgz` files to GitHub releases
- ✅ Publish a `.tgz.sha256` checksum next to every tarball
- ✅ Include all required files in the tarball
- ✅ Verify tarball contents before publishing

### 4. Documentation

- ✅ Document installation steps
- ✅ Include screenshots or demos
- ✅ List features and requirements
- ✅ Provide usage examples

## Troubleshooting

### Extension Not Appearing

**Check repository name:**

```bash
# Must contain BOTH "freelens" AND "ext"
echo "freelens-ext-myname"  # ✅ Valid
echo "freelens-plugin"      # ❌ Invalid
```

**Wait for automatic scan:**

- Scans run every 5 minutes
- Check back after 10 minutes

**Verify repository is public:**

- Private repositories are not indexed
- Make repository public in GitHub settings

### Manual Registration Failed

**Common errors:**

- Repository doesn't exist or is private
- Name doesn't contain both "freelens" and "ext"
- Network or API issues

**Solution:**

```bash
# Verify repository is accessible
curl https://api.github.com/repos/yourusername/freelens-ext-yourname

# Try registration again
curl -X POST https://freelens-registry-api.workers.dev/register \
  -H "Content-Type: application/json" \
  -d '{"repo": "yourusername/freelens-ext-yourname"}'
```

### Releases Not Showing

**Check release settings:**

- Release must be published (not draft)
- Avoid marking as pre-release unless testing
- Ensure `.tgz` file is attached to release asset

**Verify tarball:**

```bash
tar -tzf yourname-1.0.0.tgz
# Should show: package/package.json, package/dist/main.js, package/dist/renderer.js, etc.
```

## Registry API

### Health Check

```bash
curl https://freelens-registry-api.workers.dev/health
```

### Register Extension

```bash
curl -X POST https://freelens-registry-api.workers.dev/register \
  -H "Content-Type: application/json" \
  -d '{"repo": "owner/repo-name"}'
```

### Trigger Full Scan

```bash
curl -X POST https://freelens-registry-api.workers.dev/scan
```

## Support

If you encounter issues:

1. Check this documentation
2. Verify repository naming and structure
3. Wait for automatic indexing (5-10 minutes)
4. Try manual registration
5. Open an issue in the package-manager repository

## Example: Publishing a New Extension

Complete workflow:

```bash
# 1. Create repository with valid name
gh repo create freelens-ext-myname --public

# 2. Add extension code
cd freelens-ext-myname
# ... develop your extension ...

# 3. Setup semantic-release
npm install -D semantic-release @semantic-release/github @semantic-release/exec
# ... add .releaserc.json ...

# 4. Make initial commit with conventional format
git add .
git commit -m "feat: initial extension implementation"

# 5. Push to GitHub
git push origin main

# 6. Trigger release (if using semantic-release with CI)
# ... CI creates release automatically ...

# 7. Or create release manually
pnpm build
pnpm pack
sha256sum freelens-ext-myname-1.0.0.tgz > freelens-ext-myname-1.0.0.tgz.sha256
gh release create v1.0.0 --generate-notes freelens-ext-myname-1.0.0.tgz freelens-ext-myname-1.0.0.tgz.sha256

# 8. Wait for indexing or register manually
curl -X POST https://freelens-registry-api.workers.dev/register \
  -H "Content-Type: application/json" \
  -d '{"repo": "yourusername/freelens-ext-myname"}'

# 9. Check package manager in Freelens!
```

Your extension is now available for users to discover and install!
