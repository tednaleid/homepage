// ABOUTME: Serves the Stocks Page: reads the view state from the URL, gathers each Symbol's prices, and renders HTML.
// ABOUTME: Symbols are read independently, so one that fails does not stop the others from showing.
import { htmlResponse, renderLayout } from "../../site/layout";
import { renderStocksPage } from "../adapters/stocksView";
import { axisTicks } from "../core/axis";
import { DEFAULT_PERIOD } from "../core/period";
import { DEFAULT_SYMBOLS, encodeStocksQuery, MAX_LIMIT, parseStocksQuery, shownSymbols } from "../core/query";
import { buildTimeline } from "../core/timeline";
import type { QuoteSource } from "../ports/QuoteSource";

export interface StocksPageDeps {
  quotes: QuoteSource;
  now: () => number;
}

export async function handleStocks(url: URL, deps: StocksPageDeps): Promise<Response> {
  const query = parseStocksQuery(url.searchParams);
  if (!query) {
    const defaults = encodeStocksQuery({
      symbols: DEFAULT_SYMBOLS,
      period: DEFAULT_PERIOD,
      expanded: null,
      referencePrices: {},
      start: null,
      limit: MAX_LIMIT,
    });
    return new Response(null, { status: 302, headers: { Location: `/stocks?${defaults}` } });
  }

  const symbols = shownSymbols(query);
  const results = await Promise.allSettled(symbols.map((symbol) => deps.quotes.getSeries(symbol, query.period)));
  const cards = symbols.map((symbol, index) => {
    const result = results[index];
    return { symbol, series: result?.status === "fulfilled" ? result.value : null };
  });
  const times = cards.flatMap((card) => card.series?.points.map((point) => point.time) ?? []);
  const timeline = buildTimeline(query.period, deps.now(), times);

  const axis = axisTicks(query.period, timeline);

  return htmlResponse(renderLayout(`${symbols.join(", ")} stocks`, renderStocksPage({ query, cards, timeline, axis })));
}
