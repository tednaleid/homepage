// ABOUTME: Browser script for the Stocks Page: hovering a chart shows that moment's price on every Card, and clicking sets a Reference Price.
// ABOUTME: Listens on the document so it keeps working after the Page body is swapped by navigation.
import { changeDirection, changeFrom, formatChange, formatMoney } from "../stocks/core/change";
import { type HoverPoint, nearestPoint } from "../stocks/core/chart";
import { parseStocksQuery } from "../stocks/core/query";
import { navigate } from "./navigate";
import "./reorder";

const parsed = new WeakMap<Element, HoverPoint[]>();

function pointsOf(chart: SVGSVGElement): HoverPoint[] {
  let points = parsed.get(chart);
  if (!points) {
    points = JSON.parse(chart.dataset.points ?? "[]") as HoverPoint[];
    parsed.set(chart, points);
  }
  return points;
}

function formatTime(time: number, period: string): string {
  const intraday = period === "1D" || period === "1W" || period === "1M";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    ...(intraday ? { hour: "numeric", minute: "2-digit" } : { year: "numeric" }),
  }).format(time);
}

function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

function clear(): void {
  for (const card of document.querySelectorAll(".card.hovering")) card.classList.remove("hovering");
}

function show(at: number): void {
  const period = document.querySelector<HTMLElement>("main.stocks")?.dataset.period ?? "";
  for (const chart of document.querySelectorAll<SVGSVGElement>("svg.chart")) {
    const card = chart.closest(".card");
    const readout = card?.querySelector<HTMLElement>(".readout");
    const cursor = chart.querySelector(".cursor");
    const point = nearestPoint(pointsOf(chart), at);
    if (!card || !readout || !cursor || !point) {
      card?.classList.remove("hovering");
      continue;
    }
    const [position, price, time] = point;
    const x = String(position * chart.viewBox.baseVal.width);
    cursor.setAttribute("x1", x);
    cursor.setAttribute("x2", x);
    const change = changeFrom(price, Number(chart.dataset.baseline));
    readout.replaceChildren(
      span("at-price", formatMoney(price)),
      span(`change ${changeDirection(change)}`, formatChange(change)),
      span("label", formatTime(time, period)),
    );
    readout.style.left = `${position * 100}%`;
    readout.classList.toggle("before-cursor", position > 0.5);
    card.classList.add("hovering");
  }
}

function chartUnder(event: MouseEvent): { chart: SVGSVGElement; at: number } | null {
  const chart = (event.target as Element | null)?.closest?.<SVGSVGElement>("svg.chart");
  if (!chart) return null;
  const box = chart.getBoundingClientRect();
  return { chart, at: (event.clientX - box.left) / box.width };
}

function onPointer(event: PointerEvent): void {
  const under = chartUnder(event);
  if (under) show(under.at);
  else clear();
}

function setReferencePrice(event: MouseEvent): void {
  if ((event as PointerEvent).pointerType !== "mouse") return;
  const under = chartUnder(event);
  const symbol = under?.chart.closest<HTMLElement>(".card")?.dataset.symbol;
  const point = under ? nearestPoint(pointsOf(under.chart), under.at) : null;
  const query = parseStocksQuery(new URLSearchParams(location.search));
  if (!symbol || !point || !query) return;
  query.referencePrices[symbol] = point[1];
  navigate(query);
}

document.addEventListener("pointermove", onPointer);
document.addEventListener("pointerdown", onPointer);
document.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "mouse") clear();
});
document.addEventListener("pointercancel", clear);
document.addEventListener("click", setReferencePrice);
