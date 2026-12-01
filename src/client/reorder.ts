// ABOUTME: Browser script for the Stocks Page: dragging a Card by its left part moves its Symbol within the list.
// ABOUTME: The Cards reorder under the pointer as a preview, and dropping goes to the URL with the Symbols in that order.
import { moveShownSymbol, parseStocksQuery } from "../stocks/core/query";
import { navigate } from "./navigate";

/** How far the pointer travels before a press on a Card becomes a drag instead of a click. */
const DRAG_THRESHOLD_PX = 5;
const HANDLE = ".card > .info, .card.missing";

interface Drag {
  card: HTMLElement;
  pressedAtY: number;
  /** The Card that followed this one when the drag began, for putting it back. */
  originalNext: Element | null;
  moving: boolean;
}

let drag: Drag | null = null;

function handleUnder(event: Event): HTMLElement | null {
  return (event.target as Element | null)?.closest?.(HANDLE)?.closest<HTMLElement>(".card") ?? null;
}

function cardsBeside(card: HTMLElement): HTMLElement[] {
  return [...(card.parentElement?.querySelectorAll<HTMLElement>(":scope > .card") ?? [])];
}

function finish(): void {
  drag?.card.classList.remove("dragging");
  document.body.classList.remove("reordering");
  drag = null;
}

function cancel(): void {
  if (drag?.moving) drag.card.parentElement?.insertBefore(drag.card, drag.originalNext);
  finish();
}

/** A drag that ends over its own Card would otherwise count as a click on the Card's title. */
function swallowNextClick(): void {
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => document.removeEventListener("click", swallow, { capture: true }));
}

document.addEventListener("pointerdown", (event) => {
  const card = event.pointerType === "mouse" && event.button === 0 ? handleUnder(event) : null;
  if (card) drag = { card, pressedAtY: event.clientY, originalNext: card.nextElementSibling, moving: false };
});

document.addEventListener("pointermove", (event) => {
  if (!drag) return;
  if (!drag.moving) {
    if (Math.abs(event.clientY - drag.pressedAtY) < DRAG_THRESHOLD_PX) return;
    drag.moving = true;
    drag.card.classList.add("dragging");
    document.body.classList.add("reordering");
    getSelection()?.removeAllRanges();
  }
  const { card } = drag;
  const next =
    cardsBeside(card).find((other) => {
      if (other === card) return false;
      const box = other.getBoundingClientRect();
      return event.clientY < box.top + box.height / 2;
    }) ?? null;
  if (card.nextElementSibling !== next) card.parentElement?.insertBefore(card, next);
});

document.addEventListener("pointerup", () => {
  if (!drag?.moving) {
    drag = null;
    return;
  }
  const { card } = drag;
  finish();
  const query = parseStocksQuery(new URLSearchParams(location.search));
  const symbol = card.dataset.symbol;
  if (query && symbol) {
    const moved = moveShownSymbol(query, symbol, cardsBeside(card).indexOf(card));
    if (moved.symbols.join() !== query.symbols.join()) navigate(moved);
  }
  // Navigating is itself a click on a link, so the swallowing starts only after it.
  swallowNextClick();
});

document.addEventListener("pointercancel", cancel);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") cancel();
});
// A link is draggable by the browser itself, which would end the pointer drag as soon as it began.
document.addEventListener("dragstart", (event) => {
  if (handleUnder(event)) event.preventDefault();
});
