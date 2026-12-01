// ABOUTME: Renders the Stocks Page as HTML: the Period row and one Card per Symbol with an inline SVG chart.
// ABOUTME: All links are built from the query, so every view the Page can show has its own URL.
import { escapeHtml } from "../../site/html";
import type { AxisTick } from "../core/axis";
import { type Change, changeDirection, changeFrom, formatChange, formatMoney } from "../core/change";
import { chartGeometry } from "../core/chart";
import { changeLabel, PERIODS } from "../core/period";
import { encodeStocksQuery, neighbouringQueries, type StocksQuery, shownSymbols } from "../core/query";
import { LONGEST_KEPT_SILENCE_MS, type Timeline } from "../core/timeline";
import type { Series } from "../ports/QuoteSource";

export interface CardData {
  symbol: string;
  /** Null when the Symbol could not be read. */
  series: Series | null;
}

export interface StocksPageData {
  query: StocksQuery;
  cards: CardData[];
  timeline: Timeline;
  axis: AxisTick[];
}

const CHART_WIDTH = 600;
const CHART_HEIGHT = 140;
const CHART_PADDING = 6;

const eastern = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", ...options });
const dateFormat = eastern({ month: "short", day: "numeric", year: "numeric" });
const dayFormat = eastern({ month: "short", day: "numeric" });
const timeFormat = eastern({ hour: "numeric", minute: "2-digit" });

function formatAsOf(time: number): string {
  return `${dayFormat.format(time)}, ${timeFormat.format(time).replace(/\u202f/g, " ")} ET`;
}

function href(query: StocksQuery): string {
  return escapeHtml(`/stocks?${encodeStocksQuery(query)}`);
}

function renderChange(change: Change, label: string): string {
  return `<span class="change ${changeDirection(change)}">${formatChange(change)} <span class="label">${escapeHtml(label)}</span></span>`;
}

function renderPeriods(query: StocksQuery): string {
  const links = PERIODS.map((period) => {
    const current = period === query.period ? ' aria-current="page"' : "";
    return `<a href="${href({ ...query, period })}"${current}>${period}</a>`;
  });
  return `<nav class="periods" aria-label="Period">${links.join("")}</nav>`;
}

function renderAxis(axis: AxisTick[]): string {
  const labels = axis.map(
    (tick) => `<span style="left:${Number((tick.position * 100).toFixed(2))}%">${tick.label}</span>`,
  );
  return `<div class="axis" aria-hidden="true">${labels.join("")}</div>`;
}

/** A price label sitting just above a horizontal line of the chart. */
function renderLevelLabel(className: string, y: number, price: number): string {
  const top = Number(((y / CHART_HEIGHT) * 100).toFixed(1));
  return `<span class="${className}" style="top:${top}%">${formatMoney(price)}</span>`;
}

function renderTitle(query: StocksQuery, symbol: string, name: string): string {
  const expanded = query.expanded === symbol ? null : symbol;
  return `<a class="title" href="${href({ ...query, expanded })}"><span class="symbol">${escapeHtml(symbol)}</span> <span class="name">${escapeHtml(name)}</span></a>`;
}

function renderDetails(series: Series, visiblePrices: number[]): string {
  const rows: [string, string][] = [["Previous close", formatMoney(series.previousClose)]];
  if (visiblePrices.length > 0) {
    rows.push(["Period high", formatMoney(Math.max(...visiblePrices))]);
    rows.push(["Period low", formatMoney(Math.min(...visiblePrices))]);
  }
  if (series.listingDate !== null) rows.push(["Listed", dateFormat.format(series.listingDate)]);
  return `<dl class="details">${rows.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
}

function renderCard(data: StocksPageData, symbol: string, series: Series | null): string {
  const { query, timeline } = data;
  if (!series) {
    return `<article class="card missing" data-symbol="${escapeHtml(symbol)}">
<header>${renderTitle(query, symbol, "")}</header>
<p class="no-data">No data</p>
</article>`;
  }

  const isExpanded = query.expanded === symbol;
  const dayChange = changeFrom(series.price, series.previousClose);
  const periodChange = changeFrom(series.price, series.periodBaseline);
  const listedWithinTimeline = series.listingDate !== null && series.listingDate > timeline.start;
  const periodLabel = listedWithinTimeline
    ? `Since ${dateFormat.format(series.listingDate ?? 0)}`
    : changeLabel(query.period);
  const referencePrice = query.referencePrices[symbol];
  const baseline = referencePrice ?? series.periodBaseline;
  const trend = changeFrom(series.price, baseline);
  let changes = renderChange(dayChange, changeLabel("1D"));
  if (query.period !== "1D") changes += renderChange(periodChange, periodLabel);
  if (referencePrice !== undefined) {
    const { [symbol]: _cleared, ...otherPrices } = query.referencePrices;
    const clear = `<a class="clear-reference" href="${href({ ...query, referencePrices: otherPrices })}" aria-label="Clear reference price">&times;</a>`;
    changes += `<span class="reference">${renderChange(trend, `From ${formatMoney(referencePrice)}`)}${clear}</span>`;
  }

  // On these Periods some Symbols have prices around the clock and others only in the regular Session.
  const holdsPrices = query.period === "1W" || query.period === "1M";
  const geometry = chartGeometry({
    points: series.points,
    timeline,
    baseline: series.periodBaseline,
    ...(referencePrice !== undefined && { referencePrice }),
    dimExtendedHours: query.period === "1D",
    ...(holdsPrices && { holdThroughSilencesLongerThan: LONGEST_KEPT_SILENCE_MS }),
    ...(holdsPrices && !listedWithinTimeline && { leadInPrice: series.periodBaseline }),
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
    padding: CHART_PADDING,
  });
  const runs = geometry.runs
    .map((run) => `<path class="run${run.extended ? " extended" : ""}" d="${run.path}"/>`)
    .join("");
  const { referenceY } = geometry;
  const referenceLine =
    referenceY === null
      ? ""
      : `<line class="reference" x1="0" x2="${CHART_WIDTH}" y1="${referenceY}" y2="${referenceY}"/>`;
  const levelLabels =
    renderLevelLabel("baseline-label", geometry.baselineY, series.periodBaseline) +
    (referenceY === null || referencePrice === undefined
      ? ""
      : renderLevelLabel("reference-label", referenceY, referencePrice));
  const firstPoint = geometry.hoverPoints[0];
  const listingMark =
    listedWithinTimeline && firstPoint
      ? `<line class="listing" x1="${firstPoint[0] * CHART_WIDTH}" x2="${firstPoint[0] * CHART_WIDTH}" y1="0" y2="${CHART_HEIGHT}"/>`
      : "";

  return `<article class="card ${changeDirection(trend)}${isExpanded ? " expanded" : ""}" data-symbol="${escapeHtml(symbol)}">
<div class="info">
<header>${renderTitle(query, symbol, series.name)}</header>
<div class="price">${formatMoney(series.price)}</div>
<div class="changes">${changes}</div>
</div>
<div class="plot">
<div class="readout" aria-hidden="true"></div>
<div class="chart-area">
${levelLabels}<svg class="chart" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" preserveAspectRatio="none" role="img" aria-label="${escapeHtml(symbol)} price chart" data-baseline="${baseline}" data-points="${JSON.stringify(geometry.hoverPoints)}">
<line class="baseline" x1="0" x2="${CHART_WIDTH}" y1="${geometry.baselineY}" y2="${geometry.baselineY}"/>
${referenceLine}${listingMark}${runs}
<line class="cursor" y1="0" y2="${CHART_HEIGHT}"/>
</svg>
</div>
${renderAxis(data.axis)}
</div>
${
  isExpanded
    ? renderDetails(
        series,
        geometry.hoverPoints.map((point) => point[1]),
      )
    : ""
}
</article>`;
}

/** Says which Symbols of a long list are shown and links to the ones before and after them. */
function renderMore(query: StocksQuery): string {
  const shown = shownSymbols(query);
  if (shown.length === query.symbols.length) return "";
  const first = query.symbols.indexOf(shown[0] ?? "") + 1;
  const { previous, next } = neighbouringQueries(query);
  const link = (target: StocksQuery | null, label: string) =>
    target ? `<a href="${href(target)}">${label}</a>` : `<span>${label}</span>`;
  return `<nav class="more" aria-label="Symbols">${link(previous, "Previous")}<span class="shown">${first} to ${first + shown.length - 1} of ${query.symbols.length}</span>${link(next, "Next")}</nav>`;
}

export function renderStocksPage(data: StocksPageData): string {
  const asOfTimes = data.cards.flatMap((card) => (card.series ? [card.series.asOf] : []));
  const asOf = asOfTimes.length > 0 ? `<p class="as-of">As of ${formatAsOf(Math.max(...asOfTimes))}</p>` : "";
  return `<main class="stocks" data-period="${data.query.period}">
<div class="toolbar">${renderPeriods(data.query)}${asOf}</div>
<a id="script-navigation" hidden></a>
<section class="cards">
${data.cards.map((card) => renderCard(data, card.symbol, card.series)).join("\n")}
</section>
${renderMore(data.query)}
</main>`;
}
