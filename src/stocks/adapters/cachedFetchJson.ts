// ABOUTME: Fetches JSON from a provider, keeping each response in an edge cache for a caller-chosen lifetime.
// ABOUTME: This is what keeps a reload from re-requesting every Symbol from the provider.
import type { FetchJson } from "./robinhoodQuoteSource";

export interface EdgeCache {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, response: Response): Promise<void>;
}

export interface CachedFetchDeps {
  cache: EdgeCache;
  fetch: (url: string, init: { headers: Record<string, string> }) => Promise<Response>;
  /** Lets the cache write finish after the response has been sent. */
  defer: (work: Promise<unknown>) => void;
}

export function cachedFetchJson(deps: CachedFetchDeps): FetchJson {
  return async (url, ttlSeconds) => {
    const key = new Request(url);
    const cached = await deps.cache.match(key);
    if (cached) return cached.json();

    const response = await deps.fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const body = await response.text();
    const storable = new Response(body, {
      headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${ttlSeconds}` },
    });
    deps.defer(deps.cache.put(key, storable));
    return JSON.parse(body);
  };
}
