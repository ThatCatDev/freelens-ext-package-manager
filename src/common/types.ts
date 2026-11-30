/**
 * Types shared between main and renderer processes
 */

export interface GitHubRepo {
  id: number;
  name: string;
  packageJsonName?: string; // The actual package.json name (e.g., @thatcatdev/k-menu)
  full_name: string;
  description: string | null;
  html_url: string;
  stargazers_count: number;
  updated_at: string;
  owner: {
    login: string;
    avatar_url: string;
  };
}

export interface PackageRepoEntry {
  name: string;
  fullName: string;
  description: string;
  stars: number;
  updatedAt: string;
}

export interface PackageRepoDetail {
  name: string;
  fullName: string;
  description: string;
  homepage: string;
  stars: number;
  forks: number;
  language: string;
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  defaultBranch: string;
  topics: string[];
  license: string;
  owner: {
    login: string;
    avatarUrl: string;
    url: string;
  };
  repository: {
    url: string;
    cloneUrl: string;
    sshUrl: string;
  };
  packageJson: {
    name: string;
    version: string;
    description: string;
    license?: string;
    engines?: {
      freelens?: string;
      node?: string;
    };
  };
  releases: Array<{
    id: number;
    tagName: string;
    name: string;
    draft: boolean;
    prerelease: boolean;
    createdAt: string;
    publishedAt: string;
    body: string;
    assets: Array<{
      name: string;
      size: number;
      downloadCount: number;
      downloadUrl: string;
      isTarGz: boolean;
    }>;
  }>;
  tarFiles: Array<{
    filename: string;
    releaseTag: string;
    size: number;
    downloadUrl: string;
    downloadCount: number;
    type: string;
    createdAt: string;
  }>;
  latestRelease: PackageRepoDetail["releases"][number] | null;
  totalReleases: number;
  hasTarFiles: boolean;
  lastScanned: string;
}

export interface FreelensExtensionMetadata {
  name: string;
  version: string;
  description: string;
  author: {
    name: string;
    email?: string;
  };
  repository: string;
  freelens?: string;
}

export interface ExtensionPackage {
  repo: GitHubRepo;
  metadata?: FreelensExtensionMetadata;
  isInstalled: boolean;
  isInstalling: boolean;
}

export interface SearchParams {
  query?: string;
  page?: number;
  perPage?: number;
}

export interface SearchResult {
  items: GitHubRepo[];
  total_count: number;
}

/** What the main process answers to install, update and uninstall. */
export interface InstallResult {
  success: boolean;
  error?: string;
  /** The extension's package name, once it is known. */
  name?: string;
  /** Whether a `.sha256` sidecar of the release vouched for the download. */
  checksumVerified?: boolean;
}

export interface InstalledExtensionInfo {
  name: string;
  version: string;
}
