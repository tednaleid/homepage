// ABOUTME: Tests for reading and writing the Stocks Page's query parameters.
// ABOUTME: The query string is the Page's entire view state, so it must round-trip and tolerate bad input.
import { expect, test } from "bun:test";
import {
  encodeStocksQuery,
  moveShownSymbol,
  neighbouringQueries,
  parseStocksQuery,
  shownSymbols,
} from "../../src/stocks/core/query";

const parse = (search: string) => parseStocksQuery(new URLSearchParams(search));
const fail = (message: string): never => {
  throw new Error(message);
};

test("reads symbols in the order given with the default period", () => {
  expect(parse("symbols=VT,VTI,VXUS")).toEqual({
    symbols: ["VT", "VTI", "VXUS"],
    period: "1M",
    expanded: null,
    referencePrices: {},
    start: null,
    limit: 8,
  });
});

test("upper-cases symbols and drops duplicates and blanks", () => {
  expect(parse("symbols=vt,,VTI, vt")?.symbols).toEqual(["VT", "VTI"]);
});

test("drops symbols that could not be tickers", () => {
  expect(parse("symbols=VT,<script>,BRK.B")?.symbols).toEqual(["VT", "BRK.B"]);
});

test("keeps at most 100 symbols", () => {
  const many = Array.from({ length: 130 }, (_, i) => `S${i}`).join(",");
  expect(parse(`symbols=${many}`)?.symbols).toHaveLength(100);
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

const base = { symbols: ["VT", "VTI"], referencePrices: {}, start: null, limit: 8 };

test("writes readable commas and omits defaults", () => {
  expect(encodeStocksQuery({ ...base, period: "1M", expanded: null })).toBe("symbols=VT,VTI");
  expect(encodeStocksQuery({ ...base, period: "1W", expanded: "VTI" })).toBe("symbols=VT,VTI&period=1W&expanded=VTI");
});

test("reads a Reference Price written after a symbol with @", () => {
  const query = parse("symbols=VT@156,VTI,vxus@80.5");
  expect(query?.symbols).toEqual(["VT", "VTI", "VXUS"]);
  expect(query?.referencePrices).toEqual({ VT: 156, VXUS: 80.5 });
});

test("keeps the symbol and drops a Reference Price that is not a positive number", () => {
  const query = parse("symbols=VT@abc,VTI@-3,VXUS@0,TGT@");
  expect(query?.symbols).toEqual(["VT", "VTI", "VXUS", "TGT"]);
  expect(query?.referencePrices).toEqual({});
});

test("the first mention of a repeated symbol decides its Reference Price", () => {
  expect(parse("symbols=VT@156,VT@200")?.referencePrices).toEqual({ VT: 156 });
});

test("writes each Reference Price after its symbol", () => {
  const query = { ...base, period: "1M" as const, expanded: null, referencePrices: { VT: 156.5 } };
  expect(encodeStocksQuery(query)).toBe("symbols=VT@156.5,VTI");
});

test("a query survives being written and read back", () => {
  const query = parse("symbols=VT@156.25,VTI&period=1Y&expanded=VT");
  expect(query && parse(encodeStocksQuery(query))).toEqual(query);
});

const letters = (count: number) => Array.from({ length: count }, (_, i) => `S${i}`);

test("keeps every symbol of a long list and shows the first 8", () => {
  const query = parse(`symbols=${letters(24).join(",")}`);
  expect(query?.symbols).toHaveLength(24);
  expect(query?.start).toBeNull();
  expect(query?.limit).toBe(8);
  expect(query && shownSymbols(query)).toEqual(letters(24).slice(0, 8));
});

test("start names the symbol the shown ones begin at", () => {
  const query = parse(`symbols=${letters(24).join(",")}&start=s8`);
  expect(query?.start).toBe("S8");
  expect(query && shownSymbols(query)).toEqual(letters(24).slice(8, 16));
});

test("a start that is the first symbol or not in the list means the beginning", () => {
  expect(parse("symbols=VT,VTI&start=VT")?.start).toBeNull();
  expect(parse("symbols=VT,VTI&start=NVDA")?.start).toBeNull();
});

test("limit shows fewer symbols at a time, and never more than 8", () => {
  const few = parse(`symbols=${letters(24).join(",")}&limit=4`);
  expect(few && shownSymbols(few)).toEqual(letters(24).slice(0, 4));
  for (const bad of ["9", "0", "-2", "2.5", "abc"]) {
    expect(parse(`symbols=VT&limit=${bad}`)?.limit).toBe(8);
  }
});

test("neighbouring queries step by the limit and stop at both ends", () => {
  const all = `symbols=${letters(24).join(",")}`;
  const at = (search: string) => {
    const query = parse(all + search);
    const { previous, next } = neighbouringQueries(query ?? fail("no query"));
    return [previous && encodeStocksQuery(previous), next && encodeStocksQuery(next)];
  };
  expect(at("")).toEqual([null, `${all}&start=S8`]);
  expect(at("&start=S8")).toEqual([all, `${all}&start=S16`]);
  expect(at("&start=S16")).toEqual([`${all}&start=S8`, null]);
  expect(at("&start=S3&limit=5")).toEqual([`${all}&limit=5`, `${all}&start=S8&limit=5`]);
});

test("writes start and limit only when they differ from the defaults", () => {
  const query = parse("symbols=VT,VTI,VXUS&start=VTI&limit=2");
  expect(query && encodeStocksQuery(query)).toBe("symbols=VT,VTI,VXUS&start=VTI&limit=2");
  const plain = parse("symbols=VT,VTI,VXUS&start=VT&limit=8");
  expect(plain && encodeStocksQuery(plain)).toBe("symbols=VT,VTI,VXUS");
});

test("moving a shown symbol reorders the list and keeps Reference Prices", () => {
  const query = parse("symbols=VT@156,VTI,VXUS&period=1Y") ?? fail("no query");
  expect(encodeStocksQuery(moveShownSymbol(query, "VXUS", 0))).toBe("symbols=VXUS,VT@156,VTI&period=1Y");
  expect(encodeStocksQuery(moveShownSymbol(query, "VT", 2))).toBe("symbols=VTI,VXUS,VT@156&period=1Y");
  expect(moveShownSymbol(query, "VTI", 1).symbols).toEqual(query.symbols);
});

test("a position is counted among the shown symbols, and the same stretch of the list stays shown", () => {
  const query = parse("symbols=A,B,C,D,E,F&start=C&limit=3") ?? fail("no query");
  const moved = moveShownSymbol(query, "C", 2);
  expect(moved.symbols).toEqual(["A", "B", "D", "E", "C", "F"]);
  expect(moved.start).toBe("D");
  expect(shownSymbols(moved)).toEqual(["D", "E", "C"]);
});

test("moving a symbol that is not shown, or past the shown ones, changes nothing it should not", () => {
  const query = parse("symbols=A,B,C,D,E,F&start=C&limit=3") ?? fail("no query");
  expect(moveShownSymbol(query, "A", 1)).toEqual(query);
  expect(moveShownSymbol(query, "C", 9).symbols).toEqual(["A", "B", "D", "E", "C", "F"]);
});
