// ABOUTME: Tests for the Timeline, the time axis shared by every Card on the Stocks Page.
// ABOUTME: Covers where each Period starts and how a time maps to a horizontal position.
import { expect, test } from "bun:test";
import { easternToEpoch } from "../../src/stocks/core/easternTime";
import { buildTimeline, position } from "../../src/stocks/core/timeline";

const now = easternToEpoch(2026, 12, 1, 14, 6);

test("1D runs midnight to midnight Eastern on the day of the latest price", () => {
  const friday = easternToEpoch(2026, 11, 27, 17, 0);
  const saturday = easternToEpoch(2026, 11, 28, 10, 0);
  expect(buildTimeline("1D", saturday, [friday - 60_000, friday])).toEqual({
    start: easternToEpoch(2026, 11, 27, 0, 0),
    end: easternToEpoch(2026, 11, 28, 0, 0),
    breaks: [],
  });
});

test("1D falls back to the current day when there are no prices", () => {
  expect(buildTimeline("1D", now, []).start).toBe(easternToEpoch(2026, 12, 1, 0, 0));
});

test("fixed Periods start the same wall-clock span before now and end now", () => {
  expect(buildTimeline("1W", now, [])).toEqual({ start: easternToEpoch(2026, 11, 24, 14, 6), end: now, breaks: [] });
  expect(buildTimeline("1M", now, []).start).toBe(easternToEpoch(2026, 11, 1, 14, 6));
  expect(buildTimeline("3M", now, []).start).toBe(easternToEpoch(2026, 9, 1, 14, 6));
  expect(buildTimeline("1Y", now, []).start).toBe(easternToEpoch(2025, 12, 1, 14, 6));
  expect(buildTimeline("5Y", now, []).start).toBe(easternToEpoch(2021, 12, 1, 14, 6));
});

test("YTD starts at the beginning of the Eastern year", () => {
  expect(buildTimeline("YTD", now, []).start).toBe(easternToEpoch(2026, 1, 1, 0, 0));
});

test("ALL starts at the earliest price on the Page", () => {
  const listed = easternToEpoch(2001, 5, 31, 0, 0);
  expect(buildTimeline("ALL", now, [easternToEpoch(2026, 4, 2, 0, 0), listed])).toEqual({
    start: listed,
    end: now,
    breaks: [],
  });
});

test("position is the fraction of the way along the Timeline", () => {
  const timeline = { start: 1000, end: 2000, breaks: [] };
  expect(position(timeline, 1000)).toBe(0);
  expect(position(timeline, 1250)).toBe(0.25);
  expect(position(timeline, 2000)).toBe(1);
});

const HOUR = 3_600_000;

test("1W and 1M leave out stretches where no Card has prices, such as nights and weekends", () => {
  const fridayAt3 = easternToEpoch(2026, 11, 27, 15, 0);
  const fridayAt4 = easternToEpoch(2026, 11, 27, 16, 0);
  const mondayAt10 = easternToEpoch(2026, 11, 30, 10, 0);
  const mondayAt11 = easternToEpoch(2026, 11, 30, 11, 0);
  const timeline = buildTimeline("1W", now, [mondayAt10, mondayAt11, fridayAt3, fridayAt4]);
  expect(timeline.breaks).toContainEqual({ start: fridayAt4, end: mondayAt10 });
  const step = position(timeline, fridayAt4) - position(timeline, fridayAt3);
  expect(position(timeline, mondayAt10)).toBeCloseTo(position(timeline, fridayAt4), 10);
  expect(position(timeline, mondayAt11) - position(timeline, mondayAt10)).toBeCloseTo(step, 10);
});

test("a stretch is kept when any Card has prices in it", () => {
  const first = easternToEpoch(2026, 11, 30, 10, 0);
  const sparse = [first, first + 4 * HOUR];
  const dense = [1, 2, 3].map((hours) => first + hours * HOUR);
  expect(buildTimeline("1M", now, sparse).breaks).toContainEqual({ start: first, end: first + 4 * HOUR });
  expect(buildTimeline("1M", now, [...sparse, ...dense]).breaks).not.toContainEqual({
    start: first,
    end: first + 4 * HOUR,
  });
});

test("positions still run from 0 at the start to 1 at the end when stretches are left out", () => {
  const timeline = { start: 0, end: 100, breaks: [{ start: 20, end: 60 }] };
  expect(position(timeline, 0)).toBe(0);
  expect(position(timeline, 20)).toBeCloseTo(1 / 3, 10);
  expect(position(timeline, 40)).toBeCloseTo(1 / 3, 10);
  expect(position(timeline, 80)).toBeCloseTo(2 / 3, 10);
  expect(position(timeline, 100)).toBe(1);
});

test("the silence before the first price and after the last is left out too", () => {
  const first = easternToEpoch(2026, 11, 30, 10, 0);
  const timeline = buildTimeline("1W", now, [first, first + HOUR]);
  expect(position(timeline, first)).toBeCloseTo(0, 10);
  expect(position(timeline, first + HOUR)).toBeCloseTo(1, 10);
});
