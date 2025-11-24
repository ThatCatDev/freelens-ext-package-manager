/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

/**
 * Compare two semantic version strings
 * @param version1 - First version (e.g., "1.2.3")
 * @param version2 - Second version (e.g., "1.3.0")
 * @returns 1 if version1 > version2, -1 if version1 < version2, 0 if equal
 */
export function compareVersions(version1: string, version2: string): number {
  // Remove 'v' prefix if present
  const v1 = version1.replace(/^v/, "");
  const v2 = version2.replace(/^v/, "");

  const parts1 = v1.split(/[.-]/).map((part) => {
    const num = parseInt(part, 10);
    return isNaN(num) ? part : num;
  });

  const parts2 = v2.split(/[.-]/).map((part) => {
    const num = parseInt(part, 10);
    return isNaN(num) ? part : num;
  });

  const maxLength = Math.max(parts1.length, parts2.length);

  for (let i = 0; i < maxLength; i++) {
    const part1 = parts1[i] ?? 0;
    const part2 = parts2[i] ?? 0;

    if (typeof part1 === "number" && typeof part2 === "number") {
      if (part1 > part2) return 1;
      if (part1 < part2) return -1;
    } else {
      const str1 = String(part1);
      const str2 = String(part2);
      if (str1 > str2) return 1;
      if (str1 < str2) return -1;
    }
  }

  return 0;
}

/**
 * Check if an update is available
 * @param currentVersion - Currently installed version
 * @param latestVersion - Latest available version
 * @returns true if an update is available
 */
export function isUpdateAvailable(currentVersion: string, latestVersion: string): boolean {
  return compareVersions(latestVersion, currentVersion) > 0;
}
