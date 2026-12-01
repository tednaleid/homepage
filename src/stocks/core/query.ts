// ABOUTME: Reads and writes the Stocks Page's query parameters, which hold its entire view state.
// ABOUTME: Parsing tolerates malformed links; encoding omits defaults so bookmarks stay short.
import { DEFAULT_PERIOD, type Period, parsePeriod } from "./period";

export interface StocksQuery {
  symbols: string[];
  period: Period;
  expanded: string | null;
  /** Reference Price by Symbol, for the Symbols that have one. */
  referencePrices: Record<string, number>;
}

export const MAX_SYMBOLS = 20;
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
  return {
    symbols,
    period: parsePeriod(params.get("period")),
    expanded: expanded !== null && symbols.includes(expanded) ? expanded : null,
    referencePrices,
  };
}

export function encodeStocksQuery(query: StocksQuery): string {
  const symbols = query.symbols.map((symbol) => {
    const price = query.referencePrices[symbol];
    return price === undefined ? symbol : `${symbol}@${Number(price.toFixed(4))}`;
  });
  const parts = [`symbols=${symbols.join(",")}`];
  if (query.period !== DEFAULT_PERIOD) parts.push(`period=${query.period}`);
  if (query.expanded !== null) parts.push(`expanded=${query.expanded}`);
  return parts.join("&");
}
