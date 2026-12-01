// ABOUTME: Maps a request path to the Page that serves it.
// ABOUTME: The root lists the Pages; adding a Page means adding an entry to PAGES.
import { handleStocks, type StocksPageDeps } from "../stocks/app/stocksPage";
import { htmlResponse, renderLayout } from "./layout";

export type SiteDeps = StocksPageDeps;

interface PageEntry {
  path: string;
  title: string;
  handle: (url: URL, deps: SiteDeps) => Promise<Response>;
}

const PAGES: PageEntry[] = [{ path: "/stocks", title: "Stocks", handle: handleStocks }];

function renderIndex(): string {
  const links = PAGES.map((page) => `<li><a href="${page.path}">${page.title}</a></li>`).join("");
  return renderLayout("Pages", `<main class="index"><h1>Pages</h1><ul>${links}</ul></main>`);
}

const LOCAL_HOSTS = ["localhost", "127.0.0.1"];

async function servePage(url: URL, deps: SiteDeps): Promise<Response> {
  if (url.pathname === "/") return htmlResponse(renderIndex());
  const page = PAGES.find((entry) => entry.path === url.pathname);
  if (page) return page.handle(url, deps);
  return htmlResponse(renderLayout("Not found", '<main class="index"><h1>Not found</h1></main>'), 404);
}

/** Deployed hosts are https only; plain http is allowed for local development. */
export async function route(url: URL, deps: SiteDeps): Promise<Response> {
  if (url.protocol !== "https:") {
    if (LOCAL_HOSTS.includes(url.hostname)) return servePage(url, deps);
    return new Response(null, {
      status: 301,
      headers: { Location: `https://${url.host}${url.pathname}${url.search}` },
    });
  }
  const response = await servePage(url, deps);
  response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}
