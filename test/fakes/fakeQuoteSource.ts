// ABOUTME: An in-memory QuoteSource for tests, holding one Series per Symbol and Period.
// ABOUTME: Asking for anything it was not given rejects, as a real source does for an unknown Symbol.
import type { Period } from "../../src/stocks/core/period";
import type { QuoteSource, Series } from "../../src/stocks/ports/QuoteSource";

export class FakeQuoteSource implements QuoteSource {
  private readonly series = new Map<string, Series>();

  add(period: Period, series: Series): this {
    this.series.set(`${series.symbol}/${period}`, series);
    return this;
  }

  async getSeries(symbol: string, period: Period): Promise<Series> {
    const found = this.series.get(`${symbol}/${period}`);
    if (!found) throw new Error(`no series for ${symbol} over ${period}`);
    return found;
  }
}
