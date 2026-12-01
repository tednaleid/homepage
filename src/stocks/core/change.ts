// ABOUTME: Day Change and Period Change arithmetic, and how money and changes are written.
// ABOUTME: A change is a dollar amount and a percent measured from a reference price.

export interface Change {
  amount: number;
  percent: number;
}

export function changeFrom(price: number, reference: number): Change {
  const amount = price - reference;
  return { amount, percent: (amount / reference) * 100 };
}

export function changeDirection(change: Change): "up" | "down" {
  return change.amount < 0 ? "down" : "up";
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(value: number): string {
  return money.format(value);
}

export function formatChange(change: Change): string {
  const sign = change.amount < 0 ? "-" : "+";
  return `${sign}${formatMoney(Math.abs(change.amount))} (${sign}${Math.abs(change.percent).toFixed(2)}%)`;
}
