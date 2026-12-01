// ABOUTME: The Cloudflare Worker entry point: wires the real quote source and clock into the site's router.
// ABOUTME: Static assets in public/ are served by the platform before a request reaches this code.
import { route } from "./site/router";
import { cachedFetchJson, type EdgeCache } from "./stocks/adapters/cachedFetchJson";
import { robinhoodQuoteSource } from "./stocks/adapters/robinhoodQuoteSource";

export default {
  async fetch(request: Request, _env: unknown, ctx: ExecutionContext): Promise<Response> {
    const fetchJson = cachedFetchJson({
      cache: (caches as unknown as { default: EdgeCache }).default,
      fetch: (url, init) => fetch(url, init),
      defer: (work) => ctx.waitUntil(work),
    });
    return route(new URL(request.url), { quotes: robinhoodQuoteSource(fetchJson), now: () => Date.now() });
  },
};
