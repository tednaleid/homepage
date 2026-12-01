// ABOUTME: The Periods the Stocks Page can chart and the wording used for each.
// ABOUTME: A Period is chosen once per Page and applies to every Card.

export const PERIODS = ["1D", "1W", "1M", "3M", "YTD", "1Y", "5Y", "ALL"] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = "1M";

const CHANGE_LABELS: Record<Period, string> = {
  "1D": "Today",
  "1W": "Past week",
  "1M": "Past month",
  "3M": "Past 3 months",
  YTD: "Year to date",
  "1Y": "Past year",
  "5Y": "Past 5 years",
  ALL: "All time",
};

export function changeLabel(period: Period): string {
  return CHANGE_LABELS[period];
}

export function parsePeriod(value: string | null): Period {
  const upper = value?.toUpperCase();
  return PERIODS.find((period) => period === upper) ?? DEFAULT_PERIOD;
}
