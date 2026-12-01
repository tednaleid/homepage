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
