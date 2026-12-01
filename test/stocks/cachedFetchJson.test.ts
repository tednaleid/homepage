// ABOUTME: Tests the JSON fetcher that keeps provider responses in an edge cache.
// ABOUTME: Uses an in-memory cache; expiry itself is the platform's job, driven by the stored Cache-Control.
import { expect, test } from "bun:test";
import { cachedFetchJson } from "../../src/stocks/adapters/cachedFetchJson";

function setup(upstream: (request: Request) => Response) {
  const stored = new Map<string, Response>();
  const requests: Request[] = [];
  const fetchJson = cachedFetchJson({
    cache: {
      match: async (request) => stored.get(request.url)?.clone(),
      put: async (request, response) => {
        stored.set(request.url, response);
      },
    },
    fetch: async (url, init) => {
      const request = new Request(url, init);
      requests.push(request);
      return upstream(request);
    },
    defer: () => {},
  });
  return { fetchJson, stored, requests };
}

test("fetches JSON once and answers later requests from the cache", async () => {
  const { fetchJson, requests } = setup(() => Response.json({ price: 1 }));
  expect(await fetchJson("https://provider.test/a", 60)).toEqual({ price: 1 });
  expect(await fetchJson("https://provider.test/a", 60)).toEqual({ price: 1 });
  expect(requests).toHaveLength(1);
});

test("stores the response with the requested lifetime", async () => {
  const { fetchJson, stored } = setup(() => Response.json({}));
  await fetchJson("https://provider.test/a", 900);
  expect(stored.get("https://provider.test/a")?.headers.get("Cache-Control")).toBe("max-age=900");
});

test("rejects a failed response and does not cache it", async () => {
  const { fetchJson, stored } = setup(() => new Response("slow down", { status: 429 }));
  expect(fetchJson("https://provider.test/a", 60)).rejects.toThrow("429");
  expect(stored.size).toBe(0);
});

test("identifies itself with a browser-like User-Agent", async () => {
  const { fetchJson, requests } = setup(() => Response.json({}));
  await fetchJson("https://provider.test/a", 60);
  expect(requests[0]?.headers.get("User-Agent")).toBe("Mozilla/5.0");
});
