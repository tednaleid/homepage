// ABOUTME: Tests the Stocks Page end to end against a fake quote source: a URL goes in, HTML comes out.
// ABOUTME: Covers the redirect for a bare URL, what each Card shows, and how links carry the view state.
import { expect, test } from "bun:test";
import { handleStocks } from "../../src/stocks/app/stocksPage";
import { easternToEpoch } from "../../src/stocks/core/easternTime";
import type { Period } from "../../src/stocks/core/period";
import type { Series } from "../../src/stocks/ports/QuoteSource";
import { FakeQuoteSource } from "../fakes/fakeQuoteSource";

const now = easternToEpoch(2026, 12, 1, 14, 6);

function series(symbol: string, overrides: Partial<Series> = {}): Series {
  return {
    symbol,
    name: `${symbol} Fund`,
    price: 110,
    previousClose: 100,
    periodBaseline: 125,
    listingDate: easternToEpoch(2001, 5, 31, 0, 0),
    asOf: now,
    points: [
      { time: easternToEpoch(2026, 11, 10, 10, 0), price: 120 },
      { time: easternToEpoch(2026, 12, 1, 14, 0), price: 110 },
    ],
    ...overrides,
  };
}

async function page(search: string, quotes: FakeQuoteSource): Promise<string> {
  const response = await handleStocks(new URL(`https://example.test/stocks${search}`), { quotes, now: () => now });
  expect(response.status).toBe(200);
  return response.text();
}

function card(html: string, symbol: string): string {
  const symbolAt = html.indexOf(`data-symbol="${symbol}"`);
  expect(symbolAt).toBeGreaterThan(-1);
  return html.slice(html.lastIndexOf("<article", symbolAt), html.indexOf("</article>", symbolAt));
}

const monthOf = (...symbols: string[]) =>
  symbols.reduce((quotes, symbol) => quotes.add("1M", series(symbol)), new FakeQuoteSource());

test("a URL without symbols redirects to the default Symbols", async () => {
  const response = await handleStocks(new URL("https://example.test/stocks"), {
    quotes: new FakeQuoteSource(),
    now: () => now,
  });
  expect(response.status).toBe(302);
  expect(response.headers.get("Location")).toBe("/stocks?symbols=VT,VTI,VXUS");
});

test("shows one Card per Symbol in the order given", async () => {
  const html = await page("?symbols=VXUS,VT", monthOf("VT", "VXUS"));
  expect(html.indexOf('data-symbol="VXUS"')).toBeLessThan(html.indexOf('data-symbol="VT"'));
});

test("a Card shows the name, price, Day Change, and labelled Period Change", async () => {
  const vt = card(await page("?symbols=VT", monthOf("VT")), "VT");
  expect(vt).toContain("VT Fund");
  expect(vt).toContain("$110.00");
  expect(vt).toContain("+$10.00 (+10.00%)");
  expect(vt).toContain("Today");
  expect(vt).toContain("-$15.00 (-12.00%)");
  expect(vt).toContain("Past month");
});

test("a Card is coloured by its Period Change and its Day Change by its own direction", async () => {
  const vt = card(await page("?symbols=VT", monthOf("VT")), "VT");
  expect(vt).toMatch(/class="card down"/);
  expect(vt).toMatch(/class="change up">\+\$10\.00/);
  expect(vt).toMatch(/class="change down">-\$15\.00/);
});

test("on 1D the Day Change is shown once", async () => {
  const quotes = new FakeQuoteSource().add("1D", series("VT", { periodBaseline: 100 }));
  const vt = card(await page("?symbols=VT&period=1D", quotes), "VT");
  expect(vt.match(/\+\$10\.00/g)).toHaveLength(1);
});

test("a Symbol that cannot be read gets a Card saying so while the others render", async () => {
  const html = await page("?symbols=NOPE,VT", monthOf("VT"));
  expect(card(html, "NOPE")).toContain("No data");
  expect(card(html, "VT")).toContain("$110.00");
});

test("asks the quote source for the Period in the URL", async () => {
  const quotes = new FakeQuoteSource().add("1W", series("VT", { name: "Week Series" }));
  expect(await page("?symbols=VT&period=1W", quotes)).toContain("Week Series");
});

test("Period links keep the Symbols and expanded Card, and mark the selected Period", async () => {
  const html = await page("?symbols=VT,VTI&expanded=VT", monthOf("VT", "VTI"));
  expect(html).toContain('href="/stocks?symbols=VT,VTI&amp;period=1W&amp;expanded=VT"');
  expect(html).toContain('href="/stocks?symbols=VT,VTI&amp;expanded=VT" aria-current="page"');
});

test("a Card's title link expands it, and an expanded Card's title link collapses it", async () => {
  const html = await page("?symbols=VT,VTI&expanded=VT", monthOf("VT", "VTI"));
  expect(card(html, "VTI")).toContain('href="/stocks?symbols=VT,VTI&amp;expanded=VTI"');
  expect(card(html, "VT")).toContain('href="/stocks?symbols=VT,VTI"');
  expect(html).toMatch(/class="card down expanded" data-symbol="VT"/);
});

test("an expanded Card adds the previous close and the Period's high and low", async () => {
  const html = await page("?symbols=VT,VTI&expanded=VT", monthOf("VT", "VTI"));
  expect(card(html, "VT")).toContain("Previous close");
  expect(card(html, "VT")).toContain("$120.00");
  expect(card(html, "VTI")).not.toContain("Previous close");
});

test("a Symbol listed after the Timeline starts says where its Period Change is measured from", async () => {
  const listed = easternToEpoch(2026, 11, 19, 0, 0);
  const quotes = new FakeQuoteSource().add("1M", series("VT", { listingDate: listed }));
  const vt = card(await page("?symbols=VT", quotes), "VT");
  expect(vt).toContain("Since Nov 19, 2026");
  expect(vt).not.toContain("Past month");
});

test("every Card is drawn on the same Timeline", async () => {
  const late = [{ time: easternToEpoch(2026, 11, 25, 10, 0), price: 100 }];
  const quotes = new FakeQuoteSource()
    .add("ALL", series("OLD", { points: [{ time: easternToEpoch(2001, 5, 31, 0, 0), price: 50 }, ...late] }))
    .add("ALL", series("YOUNG", { points: late }));
  const html = await page("?symbols=OLD,YOUNG&period=ALL", quotes);
  const lastX = (symbol: string) => /data-points="\[.*\[([\d.]+),100,\d+\]\]"/.exec(card(html, symbol))?.[1];
  expect(lastX("YOUNG")).toBeDefined();
  expect(lastX("YOUNG")).toBe(lastX("OLD"));
});

test("escapes text that comes from the provider", async () => {
  const quotes = new FakeQuoteSource().add("1M", series("VT", { name: "A & <b>B</b>" }));
  expect(card(await page("?symbols=VT", quotes), "VT")).toContain("A &amp; &lt;b&gt;B&lt;/b&gt;");
});

test("says when the prices are from and asks search engines not to index the Page", async () => {
  const html = await page("?symbols=VT", monthOf("VT"));
  expect(html).toContain("As of Dec 1, 2:06 PM ET");
  expect(html).toContain('<meta name="robots" content="noindex">');
});

const periods: Period[] = ["1D", "1W", "1M", "3M", "YTD", "1Y", "5Y", "ALL"];
test("offers every Period", async () => {
  const html = await page("?symbols=VT", monthOf("VT"));
  for (const period of periods) expect(html).toContain(`>${period}</a>`);
});

test("every Card has time labels under its chart, starting at the origin", async () => {
  const vt = card(await page("?symbols=VT", monthOf("VT")), "VT");
  expect(vt).toContain('<div class="axis" aria-hidden="true"><span style="left:0%">Nov 1</span>');
});

const withReference = () =>
  page("?symbols=VT@100,VTI&period=1W", new FakeQuoteSource().add("1W", series("VT")).add("1W", series("VTI")));

test("a Card with a Reference Price adds the change from it as a third figure", async () => {
  const vt = card(await withReference(), "VT");
  expect(vt).toContain("Past week");
  expect(vt).toMatch(/class="change up">\+\$10\.00 \(\+10\.00%\) <span class="label">From \$100\.00<\/span>/);
  expect(card(await withReference(), "VTI")).not.toContain("From $");
});

test("a Reference Price is what the hover readout and the Card's colour measure from", async () => {
  const vt = card(await withReference(), "VT");
  expect(vt).toContain('data-baseline="100"');
  expect(vt).toMatch(/class="card up"/);
  expect(card(await withReference(), "VTI")).toMatch(/class="card down"/);
});

test("links keep Reference Prices, and a Card offers a link that clears its own", async () => {
  const html = await withReference();
  expect(html).toContain('href="/stocks?symbols=VT@100,VTI&amp;period=1Y"');
  expect(card(html, "VT")).toContain('href="/stocks?symbols=VT,VTI&amp;period=1W" aria-label="Clear reference price"');
});

const HOUR = 3_600_000;
const weekStart = easternToEpoch(2026, 11, 24, 14, 6);
const hourly = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => ({
    time: weekStart + (from + index) * HOUR,
    price: 100 + index,
  }));

function weekWithLateStarter(listingDate: number): Promise<string> {
  const quotes = new FakeQuoteSource()
    .add("1W", series("FULL", { points: hourly(0, 5) }))
    .add("1W", series("LATE", { points: hourly(3, 5), listingDate }));
  return page("?symbols=FULL,LATE&period=1W", quotes);
}

test("on 1W a Symbol whose prices start late is led in from the left edge at the Period's starting price", async () => {
  const late = card(await weekWithLateStarter(easternToEpoch(2001, 5, 31, 0, 0)), "LATE");
  expect(late).toContain('<path class="run" d="M0,');
});

test("a Symbol listed during the Period stays empty before its Listing Date", async () => {
  const late = card(await weekWithLateStarter(weekStart + 2 * HOUR), "LATE");
  expect(late).toContain('<path class="run" d="M');
  expect(late).not.toContain('<path class="run" d="M0,');
});

test("a Card with a Reference Price draws it as its own labelled line alongside the Period baseline", async () => {
  const html = await withReference();
  const vt = card(html, "VT");
  expect(vt).toContain('<line class="baseline"');
  expect(vt).toContain('<line class="reference"');
  expect(vt).toMatch(/<span class="reference-label[^>]*>\$100\.00<\/span>/);
  expect(card(html, "VTI")).toContain('<line class="baseline"');
  expect(card(html, "VTI")).not.toContain("reference");
});

test("every Card labels its Period baseline with the price it stands for", async () => {
  const vt = card(await page("?symbols=VT", monthOf("VT")), "VT");
  expect(vt).toMatch(/<span class="baseline-label[^>]*>\$125\.00<\/span>/);
});

const twelve = Array.from({ length: 12 }, (_, i) => `S${i}`);

test("a long list shows 8 Cards, reads only those Symbols, and links to the rest", async () => {
  const html = await page(`?symbols=${twelve.join(",")}`, monthOf(...twelve.slice(0, 8)));
  expect(html.match(/<article/g)).toHaveLength(8);
  expect(html).not.toContain("No data");
  expect(html).toContain("1 to 8 of 12");
  expect(html).toContain(`href="/stocks?symbols=${twelve.join(",")}&amp;start=S8"`);
});

test("the rest of a long list links back to the beginning without a start", async () => {
  const html = await page(`?symbols=${twelve.join(",")}&start=S8`, monthOf("S8", "S9", "S10", "S11"));
  expect(html.match(/<article/g)).toHaveLength(4);
  expect(html).toContain("9 to 12 of 12");
  expect(html).toContain(`href="/stocks?symbols=${twelve.join(",")}"`);
});

test("a list that fits has no links to more Symbols", async () => {
  expect(await page("?symbols=VT,VTI", monthOf("VT", "VTI"))).not.toContain('class="more"');
});

test("Period links keep the start and limit", async () => {
  const html = await page("?symbols=VT,VTI,VXUS&start=VTI&limit=2", monthOf("VTI", "VXUS"));
  expect(html).toContain('href="/stocks?symbols=VT,VTI,VXUS&amp;period=1W&amp;start=VTI&amp;limit=2"');
});
