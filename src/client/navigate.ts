// ABOUTME: Takes the browser to another view of the Stocks Page from script.
// ABOUTME: It clicks a link already on the Page, so the change goes through the same swap as every other link.
import { encodeStocksQuery, type StocksQuery } from "../stocks/core/query";

export function navigate(query: StocksQuery): void {
  const link = document.querySelector<HTMLAnchorElement>("#script-navigation");
  if (!link) return;
  link.href = `/stocks?${encodeStocksQuery(query)}`;
  link.click();
}
