// ABOUTME: Tests for the time labels drawn under each chart so the scale can be read without hovering.
// ABOUTME: The origin is always labelled, followed by calendar marks spaced far enough apart to stay legible.
import { expect, test } from "bun:test";
import { axisTicks } from "../../src/stocks/core/axis";
import { easternToEpoch } from "../../src/stocks/core/easternTime";
import { buildTimeline } from "../../src/stocks/core/timeline";

const now = easternToEpoch(2026, 12, 1, 14, 6);
const labels = (ticks: { label: string }[]) => ticks.map((tick) => tick.label);

test("1D marks the origin and the Session boundaries", () => {
  const ticks = axisTicks("1D", buildTimeline("1D", now, []));
  expect(labels(ticks)).toEqual(["12 AM", "4 AM", "9:30 AM", "4 PM", "8 PM"]);
  expect(ticks.map((tick) => tick.position)).toEqual([0, 4 / 24, 9.5 / 24, 16 / 24, 20 / 24]);
});

test("1W labels its origin and then days, skipping one too close to the origin", () => {
  const ticks = axisTicks("1W", buildTimeline("1W", now, []));
  expect(labels(ticks)).toEqual(["Nov 24", "Nov 26", "Nov 27", "Nov 28", "Nov 29", "Nov 30", "Dec 1"]);
});

test("days that fall in a stretch left off the Timeline share one label, the latest", () => {
  const timeline = {
    ...buildTimeline("1W", now, []),
    breaks: [{ start: easternToEpoch(2026, 11, 27, 20, 0), end: easternToEpoch(2026, 11, 29, 20, 0) }],
  };
  expect(labels(axisTicks("1W", timeline))).toEqual(["Nov 24", "Nov 26", "Nov 27", "Nov 29", "Dec 1"]);
});

test("1M labels its origin and then Mondays", () => {
  expect(labels(axisTicks("1M", buildTimeline("1M", now, [])))).toEqual([
    "Nov 1",
    "Nov 9",
    "Nov 16",
    "Nov 23",
    "Nov 30",
  ]);
});

test("3M, YTD, and 1Y label the origin's month and year and then months", () => {
  expect(labels(axisTicks("3M", buildTimeline("3M", now, [])))).toEqual(["Sep 2026", "Oct", "Nov"]);
  expect(labels(axisTicks("YTD", buildTimeline("YTD", now, [])))).toEqual([
    "Jan 2026",
    "Mar",
    "May",
    "Jul",
    "Sep",
    "Nov",
  ]);
  expect(labels(axisTicks("1Y", buildTimeline("1Y", now, [])))).toEqual([
    "Dec 2025",
    "Feb",
    "Apr",
    "Jun",
    "Aug",
    "Oct",
  ]);
});

test("5Y and ALL label the origin and then years", () => {
  expect(labels(axisTicks("5Y", buildTimeline("5Y", now, [])))).toEqual(["Dec 2021", "2023", "2024", "2025", "2026"]);
  const all = axisTicks("ALL", buildTimeline("ALL", now, [easternToEpoch(2001, 5, 31, 0, 0)]));
  expect(labels(all).slice(0, 3)).toEqual(["May 2001", "2004", "2007"]);
});

test("positions rise from the origin at 0", () => {
  const positions = axisTicks("1Y", buildTimeline("1Y", now, [])).map((tick) => tick.position);
  expect(positions[0]).toBe(0);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
});
