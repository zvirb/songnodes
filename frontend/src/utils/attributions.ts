export interface Attribution {
  provider: string;
  text: string;
  url: string;
}

// See ADR-081: keep only well-formed https attribution URLs
export function parseAttributions(payload: unknown): Attribution[] {
  const list = (payload as { attributions?: unknown })?.attributions;
  if (!Array.isArray(list)) return [];
  const result: Attribution[] = [];
  for (const item of list) {
    const { provider, text, url } = (item ?? {}) as Record<string, unknown>;
    if (typeof provider !== 'string' || typeof text !== 'string' || typeof url !== 'string') continue;
    try {
      if (new URL(url).protocol !== 'https:') continue;
    } catch {
      continue;
    }
    result.push({ provider, text, url });
  }
  return result;
}

export async function fetchAttributions(signal?: AbortSignal): Promise<Attribution[]> {
  try {
    const response = await fetch('/api/v1/attributions', { signal });
    return response.ok ? parseAttributions(await response.json()) : [];
  } catch {
    return [];
  }
}
