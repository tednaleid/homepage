// ABOUTME: Reads and writes the Stocks Page's query parameters, which hold its entire view state.
// ABOUTME: Parsing tolerates malformed links; encoding omits defaults so bookmarks stay short.
import { DEFAULT_PERIOD, type Period, parsePeriod } from "./period";

export interface StocksQuery {
  symbols: string[];
  period: Period;
  expanded: string | null;
}

export const MAX_SYMBOLS = 20;
export const DEFAULT_SYMBOLS = ["VT", "VTI", "VXUS"];

const SYMBOL_PATTERN = /^[A-Z0-9.-]{1,10}$/;

/** Returns null when the link names no usable Symbols. */
export function parseStocksQuery(params: URLSearchParams): StocksQuery | null {
  const requested = (params.get("symbols") ?? "").split(",").map((symbol) => symbol.trim().toUpperCase());
  const symbols = [...new Set(requested.filter((symbol) => SYMBOL_PATTERN.test(symbol)))].slice(0, MAX_SYMBOLS);
  if (symbols.length === 0) return null;
  const expanded = params.get("expanded")?.trim().toUpperCase() ?? null;
  return {
    symbols,
    period: parsePeriod(params.get("period")),
    expanded: expanded !== null && symbols.includes(expanded) ? expanded : null,
  };
}

export function encodeStocksQuery(query: StocksQuery): string {
  const parts = [`symbols=${query.symbols.join(",")}`];
  if (query.period !== DEFAULT_PERIOD) parts.push(`period=${query.period}`);
  if (query.expanded !== null) parts.push(`expanded=${query.expanded}`);
  return parts.join("&");
}
