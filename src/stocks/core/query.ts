// ABOUTME: Reads and writes the Stocks Page's query parameters, which hold its entire view state.
// ABOUTME: Parsing tolerates malformed links; encoding omits defaults so bookmarks stay short.
import { DEFAULT_PERIOD, type Period, parsePeriod } from "./period";

export interface StocksQuery {
  symbols: string[];
  period: Period;
  expanded: string | null;
  /** Reference Price by Symbol, for the Symbols that have one. */
  referencePrices: Record<string, number>;
  /** The Symbol the shown ones begin at; null for the first. */
  start: string | null;
  /** How many Symbols are shown at a time. */
  limit: number;
}

export const MAX_SYMBOLS = 100;
/**
 * The most Symbols one response can read. A Worker gets 50 outbound calls per response, and a Symbol with
 * nothing cached uses six: a cache read, a fetch, and a cache write for its name and again for its prices.
 */
export const MAX_LIMIT = 8;
export const DEFAULT_SYMBOLS = ["VT", "VTI", "VXUS"];

const SYMBOL_PATTERN = /^[A-Z0-9.-]{1,10}$/;

/** Returns null when the link names no usable Symbols. */
export function parseStocksQuery(params: URLSearchParams): StocksQuery | null {
  const symbols: string[] = [];
  const referencePrices: Record<string, number> = {};
  for (const entry of (params.get("symbols") ?? "").split(",")) {
    const [rawSymbol = "", rawPrice = ""] = entry.split("@");
    const symbol = rawSymbol.trim().toUpperCase();
    if (!SYMBOL_PATTERN.test(symbol) || symbols.includes(symbol) || symbols.length === MAX_SYMBOLS) continue;
    symbols.push(symbol);
    const price = Number(rawPrice);
    if (rawPrice.trim() !== "" && Number.isFinite(price) && price > 0) referencePrices[symbol] = price;
  }
  if (symbols.length === 0) return null;
  const expanded = params.get("expanded")?.trim().toUpperCase() ?? null;
  const start = params.get("start")?.trim().toUpperCase();
  const limit = Number(params.get("limit"));
  return {
    symbols,
    period: parsePeriod(params.get("period")),
    expanded: expanded !== null && symbols.includes(expanded) ? expanded : null,
    referencePrices,
    start: start !== undefined && symbols.indexOf(start) > 0 ? start : null,
    limit: Number.isInteger(limit) && limit >= 1 && limit <= MAX_LIMIT ? limit : MAX_LIMIT,
  };
}

function startIndex(query: StocksQuery): number {
  return query.start === null ? 0 : query.symbols.indexOf(query.start);
}

/** The Symbols this response shows: at most the limit, beginning at the start. */
export function shownSymbols(query: StocksQuery): string[] {
  const first = startIndex(query);
  return query.symbols.slice(first, first + query.limit);
}

/** The queries showing the Symbols before and after the shown ones; null where there are none. */
export function neighbouringQueries(query: StocksQuery): { previous: StocksQuery | null; next: StocksQuery | null } {
  const first = startIndex(query);
  const startingAt = (index: number): StocksQuery => ({
    ...query,
    start: index === 0 ? null : (query.symbols[index] ?? null),
  });
  return {
    previous: first > 0 ? startingAt(Math.max(0, first - query.limit)) : null,
    next: first + query.limit < query.symbols.length ? startingAt(first + query.limit) : null,
  };
}

/** Moves a shown Symbol to a position among the shown ones, leaving the same stretch of the list shown. */
export function moveShownSymbol(query: StocksQuery, symbol: string, position: number): StocksQuery {
  const shown = shownSymbols(query);
  if (!shown.includes(symbol)) return query;
  const first = startIndex(query);
  const symbols = query.symbols.filter((other) => other !== symbol);
  symbols.splice(first + Math.max(0, Math.min(position, shown.length - 1)), 0, symbol);
  return { ...query, symbols, start: first === 0 ? null : (symbols[first] ?? null) };
}

export function encodeStocksQuery(query: StocksQuery): string {
  const symbols = query.symbols.map((symbol) => {
    const price = query.referencePrices[symbol];
    return price === undefined ? symbol : `${symbol}@${Number(price.toFixed(4))}`;
  });
  const parts = [`symbols=${symbols.join(",")}`];
  if (query.period !== DEFAULT_PERIOD) parts.push(`period=${query.period}`);
  if (query.expanded !== null) parts.push(`expanded=${query.expanded}`);
  if (query.start !== null) parts.push(`start=${query.start}`);
  if (query.limit !== MAX_LIMIT) parts.push(`limit=${query.limit}`);
  return parts.join("&");
}
