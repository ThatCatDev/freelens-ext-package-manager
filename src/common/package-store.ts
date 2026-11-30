import { action, computed, makeObservable, observable } from "mobx";
import { fuzzyScore } from "./fuzzy-search";

import type { ExtensionPackage, SearchResult } from "./types";

export class PackageStore {
  allPackages: ExtensionPackage[] = [];
  filterQuery = "";
  isSearching = false;
  searchError: string | null = null;
  totalCount = 0;
  selectedPackage: ExtensionPackage | null = null;
  currentPage = 1;
  itemsPerPage = 10;

  constructor() {
    makeObservable(this, {
      allPackages: observable,
      filterQuery: observable,
      isSearching: observable,
      searchError: observable,
      totalCount: observable,
      selectedPackage: observable,
      currentPage: observable,
      itemsPerPage: observable,
      setSearching: action,
      setSearchError: action,
      setFilterQuery: action,
      setSearchResults: action,
      setInstalling: action,
      setInstalled: action,
      setSelectedPackage: action,
      setCurrentPage: action,
      packages: computed,
      paginatedPackages: computed,
      totalPages: computed,
      installedPackages: computed,
      availablePackages: computed,
    });
  }

  setSearching(value: boolean) {
    this.isSearching = value;
  }

  setSearchError(error: string | null) {
    this.searchError = error;
  }

  setFilterQuery(query: string) {
    this.filterQuery = query;
  }

  setSearchResults(result: SearchResult, installedExtensions: Array<{ name: string; version: string }> = []) {
    this.totalCount = result.total_count;
    const installedNames = installedExtensions.map((ext) => ext.name);
    this.allPackages = result.items.map((repo) => ({
      repo,
      // Check if packageJsonName exists in installed extensions
      isInstalled: repo.packageJsonName ? installedNames.includes(repo.packageJsonName) : false,
      isInstalling: false,
    }));
  }

  setInstalling(repoId: number, installing: boolean) {
    const pkg = this.allPackages.find((p) => p.repo.id === repoId);
    if (pkg) {
      pkg.isInstalling = installing;
    }
  }

  setInstalled(repoId: number, installed: boolean) {
    const pkg = this.allPackages.find((p) => p.repo.id === repoId);
    if (pkg) {
      pkg.isInstalled = installed;
      pkg.isInstalling = false;
    }
  }

  setSelectedPackage(pkg: ExtensionPackage | null) {
    this.selectedPackage = pkg;
  }

  setCurrentPage(page: number) {
    this.currentPage = page;
  }

  get packages() {
    if (!this.filterQuery) {
      return this.allPackages;
    }

    // Fuzzy filter and sort by score using the full repo name
    return this.allPackages
      .map((pkg) => {
        const score = fuzzyScore(this.filterQuery, pkg.repo.name);
        return { pkg, score };
      })
      .filter(({ score }) => score >= 0)
      .sort((a, b) => b.score - a.score)
      .map(({ pkg }) => pkg);
  }

  get installedPackages() {
    return this.packages.filter((p) => p.isInstalled);
  }

  get availablePackages() {
    return this.packages.filter((p) => !p.isInstalled);
  }

  get totalPages() {
    return Math.ceil(this.packages.length / this.itemsPerPage);
  }

  get paginatedPackages() {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const end = start + this.itemsPerPage;
    return this.packages.slice(start, end);
  }
}

export const packageStore = new PackageStore();
