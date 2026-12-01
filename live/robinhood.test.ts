// ABOUTME: Calls the live Robinhood endpoints to detect a change in their undocumented responses.
// ABOUTME: Needs the network, so it runs from `just live` and not from `just check`.
import { expect, test } from "bun:test";
import type { FetchJson } from "../src/stocks/adapters/robinhoodQuoteSource";
import { robinhoodQuoteSource } from "../src/stocks/adapters/robinhoodQuoteSource";
import { PERIODS } from "../src/stocks/core/period";

const fetchJson: FetchJson = async (url) => {
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
};

for (const period of PERIODS) {
  test(`VTI over ${period} has a name, prices, and readable times`, async () => {
    const series = await robinhoodQuoteSource(fetchJson).getSeries("VTI", period);
    expect(series.name.length).toBeGreaterThan(0);
    expect(series.price).toBeGreaterThan(0);
    expect(series.previousClose).toBeGreaterThan(0);
    expect(series.periodBaseline).toBeGreaterThan(0);
    expect(series.points.length).toBeGreaterThan(10);
    const times = series.points.map((point) => point.time);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.at(-1)).toBeLessThanOrEqual(Date.now() + 86_400_000);
  });
}
