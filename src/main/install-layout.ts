/**
 * Where Freelens v2 looks for managed extension installs, and how a build is
 * named there. The host's installer is not reachable from an extension, but its
 * discovery adopts any build it finds in this layout:
 *
 *   <userData>/extensions/<sanitized-name>/<version>-<digest8>/package.json
 *
 * An adopted build is recorded as unverified, so the user enables it once on
 * the Extensions page. Its enabled state is kept by extension name, so an
 * update of an enabled extension stays enabled.
 */

import * as path from "node:path";

// The same rule as the host's `sanitizeExtensionName`: the first "@" goes and
// the first "/" becomes "--", so "@thatcatdev/k-menu" is "thatcatdev--k-menu".
export function sanitizeExtensionName(name: string): string {
  return name.replace("@", "").replace("/", "--");
}

// npm package names: an optional scope and a name, lower-case URL-safe
// characters, no leading dot or underscore. A name read from a downloaded
// package.json is checked against it before it becomes part of a path, so that
// a crafted name such as "../../x" cannot point outside the extensions root.
const packageNamePattern = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;

export function isValidPackageName(name: unknown): name is string {
  return typeof name === "string" && name.length <= 214 && packageNamePattern.test(name);
}

// A version becomes a directory name too.
const versionPattern = /^[0-9A-Za-z.+-]+$/;

export function isValidVersion(version: unknown): version is string {
  return (
    typeof version === "string" && version.length <= 256 && versionPattern.test(version) && !version.startsWith(".")
  );
}

const digestLength = 8;

// The host's `versionDirectoryName`: the version and the first eight hex
// characters of the tarball's sha256.
export function buildDirectoryName(version: string, sha256Hex: string): string {
  return `${version}-${sha256Hex.slice(0, digestLength).toLowerCase()}`;
}

const buildDirectoryPattern = new RegExp(`^(?<version>.+)-(?<digest>[0-9a-f]{${digestLength}})$`);

export function parseBuildDirectoryName(name: string): { version: string; digest: string } | undefined {
  const groups = buildDirectoryPattern.exec(name)?.groups;

  if (!groups?.version || !groups.digest) {
    return undefined;
  }

  return { version: groups.version, digest: groups.digest };
}

export function extensionDirectory(extensionsRoot: string, name: string): string {
  const directory = path.join(extensionsRoot, sanitizeExtensionName(name));

  // Belt and braces on top of `isValidPackageName`.
  if (path.dirname(directory) !== path.resolve(extensionsRoot)) {
    throw new Error(`Refusing extension name "${name}": it does not map to a directory of the extensions root`);
  }

  return directory;
}

export function extensionStoreDirectory(userDataDirectory: string, name: string): string {
  const storeRoot = path.join(userDataDirectory, "extension-store");
  const directory = path.join(storeRoot, name);

  if (!directory.startsWith(storeRoot + path.sep)) {
    throw new Error(`Refusing extension name "${name}": it does not map to a directory of the extension store`);
  }

  return directory;
}

/**
 * Parses a `.sha256` sidecar: the bare hex digest, or `sha256sum` output that
 * may list several files, in which case the line naming `fileName` is used.
 */
export function parseChecksumSidecar(content: string, fileName: string): string | undefined {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const match = /^([0-9a-fA-F]{64})(?:\s+\*?(.+))?$/.exec(line);

    if (!match) {
      continue;
    }

    const [, digest, file] = match;

    if (!file || lines.length === 1 || path.posix.basename(file) === fileName) {
      return digest.toLowerCase();
    }
  }

  return undefined;
}
