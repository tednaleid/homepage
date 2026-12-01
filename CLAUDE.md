# Homepage

A personal site of public utility Pages served by one Cloudflare Worker. Vocabulary is in `GLOSSARY.md`; decisions are in `docs/adr/`.

## Invariants

- **No personal data in the app or the repo.** Defaults, tests, and fixtures use only VT, VTI, and VXUS. No accounts and no secrets. A Page that needs private data goes behind Cloudflare Access.
- **A Page's view state lives in its query parameters.** Every view a Page can show has its own URL, defaults are omitted, and malformed links are tolerated. Transient pointer state such as the chart hover readout is the exception.
- **Pages are server-rendered.** The Worker returns complete HTML; browser script is limited to transient behaviour (ADR 0002).
- **Provider knowledge stays in one adapter.** Quote data comes from unofficial endpoints (ADR 0001), so nothing outside `src/stocks/adapters/robinhoodQuoteSource.ts` may depend on Robinhood's response shape.

## Layout

- `src/worker.ts` wires real adapters into `src/site/router.ts`, which maps paths to Pages.
- Each Page is a directory under `src/` with `core/` (pure logic), `ports/` (interfaces), `adapters/` (providers and HTML views), and `app/` (the request handler).
- `src/client/` holds browser script, bundled into `public/` by `scripts/buildClient.ts`.
- `test/` is offline and uses fakes from `test/fakes/` and recorded responses from `test/fixtures/`. `live/` calls real endpoints.

## Commands

Use the `justfile`:

- `just check` is the gate (format, tests, lint, types). CI runs it, and `just install-hooks` makes it a pre-commit hook.
- `just test` runs the offline tests only; `just live` checks the real quote endpoints.
- `just serve` runs the site locally.
- `just clean` removes dependencies and build output. Use it instead of a bare `rm -rf`.

Red/green testing: write a failing test before implementing, then make it pass. Every commit should pass `just check`.

Pushing to `main` deploys: CI runs `just check` and, if it passes, `just publish`. `just deploy` does the same from a laptop.

## Adding a Page

Add a directory under `src/` in the same shape, then add an entry to `PAGES` in `src/site/router.ts`.
