
function getStorageKey(namespace: string): string {
  return `sn-recent-${namespace}`;
}

function isLocalStorageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function getRecentSearches(namespace: string): string[] {
  if (!isLocalStorageAvailable()) {
    return [];
  }
  try {
    const raw = localStorage.getItem(getStorageKey(namespace));
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function saveRecentSearch(
  namespace: string,
  query: string,
  maxItems = 10
): string[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return getRecentSearches(namespace);
  }

  const existing = getRecentSearches(namespace);
  const lowerTrimmed = trimmed.toLowerCase();

  const filtered = existing.filter((item) => item.toLowerCase() !== lowerTrimmed);
  const updated = [trimmed, ...filtered].slice(0, Math.max(1, maxItems));

  if (isLocalStorageAvailable()) {
    try {
      localStorage.setItem(getStorageKey(namespace), JSON.stringify(updated));
    } catch {
    }
  }

  return updated;
}

export function removeRecentSearch(namespace: string, query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return getRecentSearches(namespace);
  }

  const existing = getRecentSearches(namespace);
  const lowerTrimmed = trimmed.toLowerCase();
  const updated = existing.filter((item) => item.toLowerCase() !== lowerTrimmed);

  if (isLocalStorageAvailable()) {
    try {
      localStorage.setItem(getStorageKey(namespace), JSON.stringify(updated));
    } catch {
    }
  }

  return updated;
}

export function clearRecentSearches(namespace: string): void {
  if (!isLocalStorageAvailable()) {
    return;
  }
  try {
    localStorage.removeItem(getStorageKey(namespace));
  } catch {
  }
}
