/**
 * Whether a release built for the `engines.freelens` range of its package.json
 * can load in the running Freelens. Freelens v2 refuses an extension at
 * discovery when its range does not admit the application version, and every
 * extension published for v1 (`^1.x`) is refused.
 *
 * This covers the range syntax extensions use (`^`, `~`, comparison operators,
 * `x` wildcards, `||` and hyphen ranges), with prerelease tags ignored. It
 * answers `undefined` for a range it cannot read, so the caller can stay quiet
 * instead of guessing.
 */

type Version = [number, number, number];

function parseVersion(text: string): { version: Version; wildcardFrom: number } | undefined {
  const match = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:[-+].*)?$/.exec(text.trim());

  if (!match) {
    return undefined;
  }

  const parts = [match[1], match[2], match[3]];
  let wildcardFrom = 3;
  const version: Version = [0, 0, 0];

  for (let i = 0; i < 3; i++) {
    const part = parts[i];

    if (part === undefined || /^[xX*]$/.test(part)) {
      wildcardFrom = Math.min(wildcardFrom, i);
      continue;
    }

    if (i >= wildcardFrom) {
      // "1.x.3" is not a version anyone writes; treat the rest as wildcards.
      continue;
    }

    version[i] = Number(part);
  }

  return { version, wildcardFrom };
}

function compare(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) {
      return a[i] - b[i];
    }
  }

  return 0;
}

// The exclusive upper bound of a partial version: "1.2" → 1.3.0, "1" → 2.0.0.
function bumpAt(version: Version, index: number): Version {
  const bumped: Version = [...version];

  bumped[index] += 1;

  for (let i = index + 1; i < 3; i++) {
    bumped[i] = 0;
  }

  return bumped;
}

type Comparator = (version: Version) => boolean;

function parseComparator(token: string): Comparator[] | undefined {
  const match = /^(\^|~|>=|<=|>|<|=)?\s*(.+)$/.exec(token);

  if (!match) {
    return undefined;
  }

  const [, operator = "", rest] = match;
  const parsed = parseVersion(rest);

  if (!parsed) {
    return undefined;
  }

  const { version: base, wildcardFrom } = parsed;

  if (wildcardFrom === 0) {
    // "*", "x": anything, also after an operator.
    return [() => true];
  }

  const atLeast: Comparator = (v) => compare(v, base) >= 0;

  switch (operator) {
    case "^": {
      // The first non-zero part of the version, or the last one given, is fixed.
      const fixed = base[0] !== 0 || wildcardFrom <= 1 ? 0 : base[1] !== 0 || wildcardFrom <= 2 ? 1 : 2;
      const upper = bumpAt(base, fixed);

      return [atLeast, (v) => compare(v, upper) < 0];
    }
    case "~": {
      const upper = bumpAt(base, wildcardFrom < 2 ? 0 : 1);

      return [atLeast, (v) => compare(v, upper) < 0];
    }
    case ">=":
      return [atLeast];
    case ">":
      return wildcardFrom < 3
        ? [(v) => compare(v, bumpAt(base, wildcardFrom - 1)) >= 0]
        : [(v) => compare(v, base) > 0];
    case "<=":
      return wildcardFrom < 3
        ? [(v) => compare(v, bumpAt(base, wildcardFrom - 1)) < 0]
        : [(v) => compare(v, base) <= 0];
    case "<":
      return [(v) => compare(v, base) < 0];
    default: {
      if (wildcardFrom < 3) {
        const upper = bumpAt(base, wildcardFrom - 1);

        return [atLeast, (v) => compare(v, upper) < 0];
      }

      return [(v) => compare(v, base) === 0];
    }
  }
}

function parseRangeSet(range: string): Comparator[] | undefined {
  const hyphen = /^\s*(\S+)\s+-\s+(\S+)\s*$/.exec(range);

  if (hyphen) {
    const lower = parseComparator(`>=${hyphen[1]}`);
    const upper = parseVersion(hyphen[2]);

    if (!lower || !upper) {
      return undefined;
    }

    return [
      ...lower,
      upper.wildcardFrom < 3
        ? (v: Version) => compare(v, bumpAt(upper.version, Math.max(upper.wildcardFrom - 1, 0))) < 0
        : (v: Version) => compare(v, upper.version) <= 0,
    ];
  }

  // Join an operator to its version: ">= 1.0.0" is one comparator.
  const tokens = range
    .trim()
    .replace(/(\^|~|>=|<=|>|<|=)\s+/g, "$1")
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return [() => true];
  }

  const comparators: Comparator[] = [];

  for (const token of tokens) {
    const parsed = parseComparator(token);

    if (!parsed) {
      return undefined;
    }

    comparators.push(...parsed);
  }

  return comparators;
}

export function isCompatibleWithFreelens(range: string, freelensVersion: string): boolean | undefined {
  const parsedVersion = parseVersion(freelensVersion);

  if (!parsedVersion) {
    return undefined;
  }

  let anyUnreadable = false;

  for (const set of range.split("||")) {
    const comparators = parseRangeSet(set);

    if (!comparators) {
      anyUnreadable = true;
      continue;
    }

    if (comparators.every((comparator) => comparator(parsedVersion.version))) {
      return true;
    }
  }

  return anyUnreadable ? undefined : false;
}
