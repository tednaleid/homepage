// ABOUTME: Tests for Day Change and Period Change arithmetic and how money and changes are written.
// ABOUTME: A change is a dollar amount and a percent measured from a reference price.
import { expect, test } from "bun:test";
import { changeDirection, changeFrom, formatChange, formatMoney } from "../../src/stocks/core/change";

test("a change is the dollar and percent difference from the reference price", () => {
  const change = changeFrom(364.64, 361.08);
  expect(change.amount).toBeCloseTo(3.56, 10);
  expect(change.percent).toBeCloseTo(0.9859, 3);
});

test("money is written with a dollar sign, thousands separators, and two decimals", () => {
  expect(formatMoney(42.2)).toBe("$42.20");
  expect(formatMoney(1234.567)).toBe("$1,234.57");
});

test("a gain is written with plus signs", () => {
  expect(formatChange(changeFrom(364.64, 361.08))).toBe("+$3.56 (+0.99%)");
});

test("a loss is written with minus signs before the dollar sign", () => {
  expect(formatChange(changeFrom(364.64, 374.02))).toBe("-$9.38 (-2.51%)");
});

test("a change is up unless the price fell", () => {
  expect(changeDirection(changeFrom(11, 10))).toBe("up");
  expect(changeDirection(changeFrom(10, 10))).toBe("up");
  expect(changeDirection(changeFrom(9, 10))).toBe("down");
});
