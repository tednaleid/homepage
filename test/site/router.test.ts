// ABOUTME: Tests how the site maps a request path to a Page.
// ABOUTME: The root lists the Pages, each Page has its own path, and anything else is not found.
import { expect, test } from "bun:test";
import { route } from "../../src/site/router";
import { FakeQuoteSource } from "../fakes/fakeQuoteSource";

const deps = { quotes: new FakeQuoteSource(), now: () => 0 };
const get = (path: string) => route(new URL(`https://example.test${path}`), deps);

test("the root lists the Pages", async () => {
  const response = await get("/");
  expect(response.status).toBe(200);
  expect(await response.text()).toContain('<a href="/stocks">Stocks</a>');
});

test("the Stocks Page is served at /stocks", async () => {
  const response = await get("/stocks");
  expect(response.headers.get("Location")).toBe("/stocks?symbols=VT,VTI,VXUS");
});

test("an unknown path is not found", async () => {
  expect((await get("/nope")).status).toBe(404);
});

test("a plain http request to a deployed host is redirected to https with its path and query", async () => {
  const response = await route(new URL("http://homepage.example.workers.dev/stocks?symbols=VT@156,VTI"), deps);
  expect(response.status).toBe(301);
  expect(response.headers.get("Location")).toBe("https://homepage.example.workers.dev/stocks?symbols=VT@156,VTI");
});

test("local development is served over plain http", async () => {
  expect((await route(new URL("http://localhost:8787/"), deps)).status).toBe(200);
  expect((await route(new URL("http://127.0.0.1:8787/"), deps)).status).toBe(200);
});

test("https responses tell the browser to keep using https", async () => {
  expect((await get("/")).headers.get("Strict-Transport-Security")).toBe("max-age=31536000");
  expect((await route(new URL("http://localhost:8787/"), deps)).headers.get("Strict-Transport-Security")).toBeNull();
});
