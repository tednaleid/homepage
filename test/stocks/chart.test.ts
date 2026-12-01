// ABOUTME: Tests for turning a Symbol's prices into the line geometry drawn on its Card.
// ABOUTME: Horizontal position comes from the shared Timeline; vertical position from the Card's own price range.
import { expect, test } from "bun:test";
import { chartGeometry, nearestPoint } from "../../src/stocks/core/chart";
import { easternToEpoch } from "../../src/stocks/core/easternTime";

const timeline = { start: 0, end: 100, breaks: [] };
const size = { width: 200, height: 100, padding: 10 };

test("places times across the width and puts the highest price at the top", () => {
  const geometry = chartGeometry({
    points: [
      { time: 0, price: 10 },
      { time: 50, price: 20 },
      { time: 100, price: 15 },
    ],
    timeline,
    baseline: 10,
    dimExtendedHours: false,
    ...size,
  });
  expect(geometry.runs).toEqual([{ path: "M0,90 L100,10 L200,50", extended: false }]);
});

test("the baseline is part of the price range and gets its own height", () => {
  const geometry = chartGeometry({
    points: [
      { time: 0, price: 20 },
      { time: 100, price: 30 },
    ],
    timeline,
    baseline: 10,
    dimExtendedHours: false,
    ...size,
  });
  expect(geometry.baselineY).toBe(90);
  expect(geometry.runs[0]?.path).toBe("M0,50 L200,10");
});

test("leaves out prices that fall outside the Timeline", () => {
  const geometry = chartGeometry({
    points: [
      { time: -10, price: 99 },
      { time: 50, price: 20 },
      { time: 100, price: 10 },
    ],
    timeline,
    baseline: 10,
    dimExtendedHours: false,
    ...size,
  });
  expect(geometry.runs[0]?.path).toBe("M100,10 L200,90");
});

test("draws a flat price through the middle", () => {
  const geometry = chartGeometry({
    points: [
      { time: 0, price: 10 },
      { time: 100, price: 10 },
    ],
    timeline,
    baseline: 10,
    dimExtendedHours: false,
    ...size,
  });
  expect(geometry.runs[0]?.path).toBe("M0,50 L200,50");
  expect(geometry.baselineY).toBe(50);
});

test("has no runs when there are no prices", () => {
  const geometry = chartGeometry({ points: [], timeline, baseline: 10, dimExtendedHours: false, ...size });
  expect(geometry.runs).toEqual([]);
  expect(geometry.hoverPoints).toEqual([]);
});

test("splits the line where Extended Hours meet the regular Session, keeping it continuous", () => {
  const day = { start: easternToEpoch(2026, 12, 1, 0, 0), end: easternToEpoch(2026, 12, 2, 0, 0), breaks: [] };
  const geometry = chartGeometry({
    points: [
      { time: easternToEpoch(2026, 12, 1, 6, 0), price: 10 },
      { time: easternToEpoch(2026, 12, 1, 9, 0), price: 20 },
      { time: easternToEpoch(2026, 12, 1, 12, 0), price: 10 },
      { time: easternToEpoch(2026, 12, 1, 18, 0), price: 20 },
    ],
    timeline: day,
    baseline: 10,
    dimExtendedHours: true,
    width: 240,
    height: 100,
    padding: 10,
  });
  expect(geometry.runs).toEqual([
    { path: "M60,90 L90,10", extended: true },
    { path: "M90,10 L120,90", extended: false },
    { path: "M120,90 L180,10", extended: true },
  ]);
});

test("hover points carry the Timeline position, price, and time of each drawn price", () => {
  const geometry = chartGeometry({
    points: [{ time: 25, price: 12 }],
    timeline,
    baseline: 10,
    dimExtendedHours: false,
    ...size,
  });
  expect(geometry.hoverPoints).toEqual([[0.25, 12, 25]]);
});

test("the nearest hover point is the one closest to the pointer's Timeline position", () => {
  const points: [number, number, number][] = [
    [0.2, 10, 1],
    [0.4, 11, 2],
    [0.9, 12, 3],
  ];
  expect(nearestPoint(points, 0.33)).toEqual([0.4, 11, 2]);
  expect(nearestPoint(points, 0.7)).toEqual([0.9, 12, 3]);
});

test("there is no nearest point where the chart is empty", () => {
  const points: [number, number, number][] = [
    [0.5, 10, 1],
    [0.6, 11, 2],
  ];
  expect(nearestPoint(points, 0.2)).toBeNull();
  expect(nearestPoint(points, 0.9)).toBeNull();
  expect(nearestPoint([], 0.5)).toBeNull();
});
