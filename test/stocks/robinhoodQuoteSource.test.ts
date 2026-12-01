// ABOUTME: Tests the Robinhood adapter against recorded responses for VTI.
// ABOUTME: Robinhood describes its chart with display labels, so these pin down how labels become times.
import { expect, test } from "bun:test";
import { type FetchJson, robinhoodQuoteSource } from "../../src/stocks/adapters/robinhoodQuoteSource";
import { easternToEpoch } from "../../src/stocks/core/easternTime";
import chartAll from "../fixtures/robinhood/chart-VTI-all.json";
import chartDay from "../fixtures/robinhood/chart-VTI-day.json";
import chartMonth from "../fixtures/robinhood/chart-VTI-month.json";
import chartWeek from "../fixtures/robinhood/chart-VTI-week.json";
import instrument from "../fixtures/robinhood/instrument-VTI.json";

const VTI_ID = "18226051-6bfa-4c56-bd9a-d7575f0245c1";

function recorded(charts: Record<string, unknown>) {
  const requests: { url: string; ttlSeconds: number }[] = [];
  const fetchJson: FetchJson = async (url, ttlSeconds) => {
    requests.push({ url, ttlSeconds });
    if (url.includes("/instruments/?symbol=VTI")) return instrument;
    if (url.includes("/instruments/?symbol=")) return { results: [] };
    const span = new URL(url).searchParams.get("display_span") ?? "";
    if (url.includes(VTI_ID) && span in charts) return charts[span];
    throw new Error(`unexpected request ${url}`);
  };
  return { source: robinhoodQuoteSource(fetchJson), requests };
}

function syntheticChart(updatedAt: string, labels: string[]) {
  return {
    chart_section: {
      quote: { last_trade_price: "10.000000", previous_close: "9.000000", updated_at: updatedAt },
      normalization_data: { price_baseline: "8.000000" },
      chart: {
        lines: [
          {
            identifier: "price",
            segments: [
              {
                points: labels.map((value) => ({
                  cursor_data: { label: { value }, price_chart_data: { dollar_value: { amount: "10" } } },
                })),
              },
            ],
          },
        ],
      },
    },
  };
}

test("reads the name, current price, previous close, and Period baseline", async () => {
  const series = await recorded({ month: chartMonth }).source.getSeries("VTI", "1M");
  expect(series.symbol).toBe("VTI");
  expect(series.name).toBe("Vanguard Morningstar Total Stock Market ETF");
  expect(series.price).toBe(364.64);
  expect(series.previousClose).toBe(361.08);
  expect(series.periodBaseline).toBe(374.02);
  expect(series.asOf).toBe(Date.parse(chartMonth.chart_section.quote.updated_at));
  expect(series.listingDate).toBe(easternToEpoch(2001, 5, 31, 0, 0));
});

test("turns month labels, which carry a date and time but no year, into Eastern times", async () => {
  const { points } = await recorded({ month: chartMonth }).source.getSeries("VTI", "1M");
  expect(points).toHaveLength(122);
  expect(points[0]?.time).toBe(easternToEpoch(2026, 11, 2, 11, 0));
  expect(points.at(-1)).toEqual({ time: easternToEpoch(2026, 12, 1, 14, 6), price: 364.64 });
});

test("places 1D labels, which carry only a time, on the day of the quote", async () => {
  const { points } = await recorded({ day: chartDay }).source.getSeries("VTI", "1D");
  expect(points).toHaveLength(120);
  expect(points[0]).toEqual({ time: easternToEpoch(2026, 12, 1, 0, 0), price: 361.8 });
});

test("reads every segment of a week chart in time order", async () => {
  const { points } = await recorded({ week: chartWeek }).source.getSeries("VTI", "1W");
  expect(points[0]?.time).toBe(easternToEpoch(2026, 11, 24, 1, 0));
  const times = points.map((point) => point.time);
  expect(times).toEqual([...times].sort((a, b) => a - b));
});

test("reads dated labels and collapses the repeated listing marker into one point", async () => {
  const { points } = await recorded({ all: chartAll }).source.getSeries("VTI", "ALL");
  expect(points[0]?.time).toBe(easternToEpoch(2001, 5, 31, 0, 0));
  expect(points[1]?.time).toBe(easternToEpoch(2001, 6, 29, 0, 0));
  expect(points.at(-1)?.time).toBe(easternToEpoch(2026, 12, 1, 0, 0));
});

test("a label without a year belongs to the previous year when it would otherwise be in the future", async () => {
  const chart = syntheticChart("2027-01-02T15:00:00+00:00", ["DEC 29, 1:00 PM", "JAN 2, 9:35 AM"]);
  const { points } = await recorded({ week: chart }).source.getSeries("VTI", "1W");
  expect(points.map((point) => point.time)).toEqual([
    easternToEpoch(2026, 12, 29, 13, 0),
    easternToEpoch(2027, 1, 2, 9, 35),
  ]);
});

test("skips points whose label it cannot read", async () => {
  const chart = syntheticChart("2026-12-01T19:00:00+00:00", ["DEC 1, 1:00 PM", "sometime"]);
  const { points } = await recorded({ week: chart }).source.getSeries("VTI", "1W");
  expect(points).toHaveLength(1);
});

test("rejects a Symbol that Robinhood does not know", async () => {
  expect(recorded({}).source.getSeries("NOPE", "1M")).rejects.toThrow("NOPE");
});

test("caches the Symbol lookup for a day, 1D charts for a minute, and other charts for fifteen minutes", async () => {
  const { source, requests } = recorded({ day: chartDay, month: chartMonth });
  await source.getSeries("VTI", "1D");
  await source.getSeries("VTI", "1M");
  expect(requests.map((request) => request.ttlSeconds)).toEqual([86_400, 60, 86_400, 900]);
  expect(requests[1]?.url).toBe(
    `https://bonfire.robinhood.com/instruments/${VTI_ID}/detail-page-live-updating-data/?display_span=day&hide_extended_hours=false`,
  );
});
