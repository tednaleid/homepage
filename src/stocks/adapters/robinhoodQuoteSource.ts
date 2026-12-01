// ABOUTME: Reads prices from the unofficial endpoints behind Robinhood's public stock pages (see ADR 0001).
// ABOUTME: Those responses describe a chart with display labels, so this turns labels back into Eastern times.
import { easternParts, easternToEpoch } from "../core/easternTime";
import type { Period } from "../core/period";
import type { PricePoint, QuoteSource, Series } from "../ports/QuoteSource";

/** Fetches a URL as JSON, reusing a response younger than `ttlSeconds`. Rejects on a non-success status. */
export type FetchJson = (url: string, ttlSeconds: number) => Promise<unknown>;

const SPANS: Record<Period, string> = {
  "1D": "day",
  "1W": "week",
  "1M": "month",
  "3M": "3month",
  YTD: "ytd",
  "1Y": "year",
  "5Y": "5year",
  ALL: "all",
};

const LOOKUP_TTL_SECONDS = 86_400;
const DAY_CHART_TTL_SECONDS = 60;
const CHART_TTL_SECONDS = 900;
const DAY_MS = 86_400_000;

interface Instrument {
  id: string;
  name: string;
  simple_name: string | null;
  list_date: string | null;
}

interface ChartPoint {
  cursor_data: { label: { value: string | null }; price_chart_data: { dollar_value: { amount: string } } } | null;
}

interface ChartResponse {
  chart_section: {
    quote: {
      last_trade_price: string;
      last_non_reg_trade_price?: string | null;
      previous_close: string;
      updated_at: string;
    };
    normalization_data: { price_baseline: string };
    chart: { lines: { identifier: string; segments: { points: ChartPoint[] }[] }[] };
  };
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DATED = /^(?:LISTED ON )?([A-Z]{3}) (\d{1,2}), (\d{4})$/;
const DATE_AND_TIME = /^([A-Z]{3}) (\d{1,2}), (\d{1,2}):(\d{2}) (AM|PM)$/;
const TIME_ONLY = /^(\d{1,2}):(\d{2}) (AM|PM)$/;

function hour24(hour: string, meridiem: string): number {
  return (Number(hour) % 12) + (meridiem === "PM" ? 12 : 0);
}

/** Returns null for a label in a form Robinhood has not been seen to use. */
function labelToEpoch(label: string, asOf: number): number | null {
  const dated = DATED.exec(label);
  if (dated) {
    const month = MONTHS.indexOf(dated[1] ?? "") + 1;
    return month > 0 ? easternToEpoch(Number(dated[3]), month, Number(dated[2]), 0, 0) : null;
  }
  const today = easternParts(asOf);
  const dateAndTime = DATE_AND_TIME.exec(label);
  if (dateAndTime) {
    const month = MONTHS.indexOf(dateAndTime[1] ?? "") + 1;
    if (month === 0) return null;
    const at = (year: number) =>
      easternToEpoch(
        year,
        month,
        Number(dateAndTime[2]),
        hour24(dateAndTime[3] ?? "", dateAndTime[5] ?? ""),
        Number(dateAndTime[4]),
      );
    const thisYear = at(today.year);
    return thisYear > asOf + DAY_MS ? at(today.year - 1) : thisYear;
  }
  const timeOnly = TIME_ONLY.exec(label);
  if (timeOnly) {
    return easternToEpoch(
      today.year,
      today.month,
      today.day,
      hour24(timeOnly[1] ?? "", timeOnly[3] ?? ""),
      Number(timeOnly[2]),
    );
  }
  return null;
}

function readPoints(chart: ChartResponse, asOf: number): PricePoint[] {
  const priceLine = chart.chart_section.chart.lines.find((line) => line.identifier === "price");
  const points: PricePoint[] = [];
  for (const segment of priceLine?.segments ?? []) {
    for (const point of segment.points) {
      const label = point.cursor_data?.label.value;
      const time = label ? labelToEpoch(label, asOf) : null;
      if (!point.cursor_data || time === null) continue;
      const price = Number(point.cursor_data.price_chart_data.dollar_value.amount);
      if (points.at(-1)?.time === time) points.pop();
      points.push({ time, price });
    }
  }
  return points;
}

function listingDateToEpoch(listDate: string | null): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(listDate ?? "");
  return match ? easternToEpoch(Number(match[1]), Number(match[2]), Number(match[3]), 0, 0) : null;
}

export function robinhoodQuoteSource(fetchJson: FetchJson): QuoteSource {
  return {
    async getSeries(symbol: string, period: Period): Promise<Series> {
      const lookup = (await fetchJson(
        `https://api.robinhood.com/instruments/?symbol=${encodeURIComponent(symbol)}`,
        LOOKUP_TTL_SECONDS,
      )) as { results: Instrument[] };
      const instrument = lookup.results[0];
      if (!instrument) throw new Error(`Robinhood does not know the symbol ${symbol}`);

      const chart = (await fetchJson(
        `https://bonfire.robinhood.com/instruments/${instrument.id}/detail-page-live-updating-data/?display_span=${SPANS[period]}&hide_extended_hours=false`,
        period === "1D" ? DAY_CHART_TTL_SECONDS : CHART_TTL_SECONDS,
      )) as ChartResponse;
      const { quote, normalization_data } = chart.chart_section;
      const asOf = Date.parse(quote.updated_at);

      return {
        symbol,
        name: instrument.simple_name ?? instrument.name,
        price: Number(quote.last_non_reg_trade_price ?? quote.last_trade_price),
        previousClose: Number(quote.previous_close),
        periodBaseline: Number(normalization_data.price_baseline),
        listingDate: listingDateToEpoch(instrument.list_date),
        asOf,
        points: readPoints(chart, asOf),
      };
    },
  };
}
