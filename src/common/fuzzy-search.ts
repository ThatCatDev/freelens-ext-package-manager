/**
 * Simple fuzzy search implementation
 * Checks if all characters in the query appear in order in the target string
 */
export function fuzzyMatch(query: string, target: string): boolean {
  if (!query) return true;

  const lowerQuery = query.toLowerCase();
  const lowerTarget = target.toLowerCase();

  let queryIndex = 0;

  for (let i = 0; i < lowerTarget.length && queryIndex < lowerQuery.length; i++) {
    if (lowerTarget[i] === lowerQuery[queryIndex]) {
      queryIndex++;
    }
  }

  return queryIndex === lowerQuery.length;
}

/**
 * Calculate a fuzzy match score (higher is better)
 * Used for ranking search results
 */
export function fuzzyScore(query: string, target: string): number {
  if (!query) return 0;

  const lowerQuery = query.toLowerCase();
  const lowerTarget = target.toLowerCase();

  let score = 0;
  let queryIndex = 0;
  let consecutiveMatches = 0;

  for (let i = 0; i < lowerTarget.length && queryIndex < lowerQuery.length; i++) {
    if (lowerTarget[i] === lowerQuery[queryIndex]) {
      // Boost score for consecutive matches
      consecutiveMatches++;
      score += 1 + consecutiveMatches;
      queryIndex++;
    } else {
      consecutiveMatches = 0;
    }
  }

  // Penalize if not all characters were matched
  if (queryIndex !== lowerQuery.length) {
    return -1;
  }

  // Boost exact matches
  if (lowerTarget.includes(lowerQuery)) {
    score += 100;
  }

  // Boost matches at the start
  if (lowerTarget.startsWith(lowerQuery)) {
    score += 200;
  }

  return score;
}
