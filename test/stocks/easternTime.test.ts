// ABOUTME: Tests for converting between US Eastern wall-clock time and epoch milliseconds.
// ABOUTME: Covers both sides of daylight saving and the trading Session boundaries.
import { expect, test } from "bun:test";
import { easternParts, easternToEpoch, isExtendedHours } from "../../src/stocks/core/easternTime";

test("converts a winter Eastern time using the UTC-5 offset", () => {
  expect(easternToEpoch(2026, 12, 1, 9, 30)).toBe(Date.UTC(2026, 11, 1, 14, 30));
});

test("converts a summer Eastern time using the UTC-4 offset", () => {
  expect(easternToEpoch(2026, 7, 1, 9, 30)).toBe(Date.UTC(2026, 6, 1, 13, 30));
});

test("reads Eastern wall-clock parts from an epoch", () => {
  expect(easternParts(Date.UTC(2026, 11, 2, 3, 15))).toEqual({ year: 2026, month: 12, day: 1, hour: 22, minute: 15 });
});

test("the regular Session runs from 9:30 AM to 4:00 PM Eastern", () => {
  expect(isExtendedHours(easternToEpoch(2026, 12, 1, 9, 25))).toBe(true);
  expect(isExtendedHours(easternToEpoch(2026, 12, 1, 9, 30))).toBe(false);
  expect(isExtendedHours(easternToEpoch(2026, 12, 1, 15, 55))).toBe(false);
  expect(isExtendedHours(easternToEpoch(2026, 12, 1, 16, 5))).toBe(true);
});
