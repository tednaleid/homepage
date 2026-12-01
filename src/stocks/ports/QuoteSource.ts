// ABOUTME: The port through which the Stocks Page obtains prices for one Symbol over one Period.
// ABOUTME: It speaks in epoch milliseconds and dollar prices so any market data provider can sit behind it.
import type { Period } from "../core/period";

export interface PricePoint {
  time: number;
  price: number;
}

export interface Series {
  symbol: string;
  name: string;
  price: number;
  previousClose: number;
  /** The reference price for Period Change: the price at the start of the Period, or at listing if later. */
  periodBaseline: number;
  /** Start of the Listing Date in Eastern time, or null when the provider does not say. */
  listingDate: number | null;
  asOf: number;
  points: PricePoint[];
}

export interface QuoteSource {
  /** Rejects when the Symbol is unknown or the provider cannot be read. */
  getSeries(symbol: string, period: Period): Promise<Series>;
}
