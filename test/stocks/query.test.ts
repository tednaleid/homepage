// ABOUTME: Tests for reading and writing the Stocks Page's query parameters.
// ABOUTME: The query string is the Page's entire view state, so it must round-trip and tolerate bad input.
import { expect, test } from "bun:test";
import { encodeStocksQuery, parseStocksQuery } from "../../src/stocks/core/query";

const parse = (search: string) => parseStocksQuery(new URLSearchParams(search));

test("reads symbols in the order given with the default period", () => {
  expect(parse("symbols=VT,VTI,VXUS")).toEqual({ symbols: ["VT", "VTI", "VXUS"], period: "1M", expanded: null });
});

test("upper-cases symbols and drops duplicates and blanks", () => {
  expect(parse("symbols=vt,,VTI, vt")?.symbols).toEqual(["VT", "VTI"]);
});

test("drops symbols that could not be tickers", () => {
  expect(parse("symbols=VT,<script>,BRK.B")?.symbols).toEqual(["VT", "BRK.B"]);
});

test("keeps at most 20 symbols", () => {
  const many = Array.from({ length: 30 }, (_, i) => `S${i}`).join(",");
  expect(parse(`symbols=${many}`)?.symbols).toHaveLength(20);
});

test("returns null when no usable symbols are given", () => {
  expect(parse("")).toBeNull();
  expect(parse("symbols=")).toBeNull();
});

test("reads the period case-insensitively and falls back to the default for unknown values", () => {
  expect(parse("symbols=VT&period=1w")?.period).toBe("1W");
  expect(parse("symbols=VT&period=2Q")?.period).toBe("1M");
});

test("expands only a symbol that is on the Page", () => {
  expect(parse("symbols=VT,VTI&expanded=vti")?.expanded).toBe("VTI");
  expect(parse("symbols=VT,VTI&expanded=NVDA")?.expanded).toBeNull();
});

test("writes readable commas and omits defaults", () => {
  expect(encodeStocksQuery({ symbols: ["VT", "VTI"], period: "1M", expanded: null })).toBe("symbols=VT,VTI");
  expect(encodeStocksQuery({ symbols: ["VT", "VTI"], period: "1W", expanded: "VTI" })).toBe(
    "symbols=VT,VTI&period=1W&expanded=VTI",
  );
});
