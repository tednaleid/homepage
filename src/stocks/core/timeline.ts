// ABOUTME: The Timeline is the time axis shared by every Card on the Stocks Page.
// ABOUTME: Cards line up on it, so a Symbol with less history is empty where it has no prices.
import { easternParts, easternToEpoch } from "./easternTime";
import type { Period } from "./period";

export interface Break {
  start: number;
  end: number;
}

export interface Timeline {
  start: number;
  end: number;
  /** Stretches left off the axis, in time order and not overlapping. */
  breaks: Break[];
}

const MONTHS_BACK: Partial<Record<Period, number>> = { "1M": 1, "3M": 3, "1Y": 12, "5Y": 60 };

/** 1W and 1M have hourly prices, so a longer silence across every Card is a night, weekend, or holiday. */
export const LONGEST_KEPT_SILENCE_MS = 90 * 60_000;

function silences(start: number, end: number, times: number[]): Break[] {
  const priced = [...new Set(times)].filter((time) => time >= start && time <= end).sort((a, b) => a - b);
  if (priced.length === 0) return [];
  const marks = [start, ...priced, end];
  const breaks: Break[] = [];
  for (let index = 1; index < marks.length; index++) {
    const from = marks[index - 1] ?? 0;
    const to = marks[index] ?? 0;
    if (to - from > LONGEST_KEPT_SILENCE_MS) breaks.push({ start: from, end: to });
  }
  return breaks;
}

/** `times` holds the price times of every Card on the Page. */
export function buildTimeline(period: Period, now: number, times: number[]): Timeline {
  if (period === "1D") {
    const latest = times.length > 0 ? Math.max(...times) : now;
    const { year, month, day } = easternParts(latest);
    return {
      start: easternToEpoch(year, month, day, 0, 0),
      end: easternToEpoch(year, month, day + 1, 0, 0),
      breaks: [],
    };
  }
  const { year, month, day, hour, minute } = easternParts(now);
  if (period === "YTD") return { start: easternToEpoch(year, 1, 1, 0, 0), end: now, breaks: [] };
  if (period === "ALL") return { start: times.length > 0 ? Math.min(...times) : now, end: now, breaks: [] };
  if (period === "1W") {
    const start = easternToEpoch(year, month, day - 7, hour, minute);
    return { start, end: now, breaks: silences(start, now, times) };
  }
  const start = easternToEpoch(year, month - (MONTHS_BACK[period] ?? 0), day, hour, minute);
  return { start, end: now, breaks: period === "1M" ? silences(start, now, times) : [] };
}

/** The fraction of the way along the Timeline, counting only time that is on the axis. */
export function position(timeline: Timeline, time: number): number {
  let skippedBefore = 0;
  let skippedInAll = 0;
  for (const gap of timeline.breaks) {
    skippedInAll += gap.end - gap.start;
    skippedBefore += Math.max(0, Math.min(time, gap.end) - gap.start);
  }
  return (time - timeline.start - skippedBefore) / (timeline.end - timeline.start - skippedInAll);
}
