# Quote data comes from unofficial endpoints

The Stocks Page reads prices from the undocumented endpoints behind Robinhood's public stock pages, which need no login or key. It is the only free source found with all four Sessions (including overnight), every Period, and the Symbol's name and previous close. The Yahoo Finance chart endpoint is the fallback; it covers everything except the overnight Session.

Both are unofficial, likely against the providers' terms for automated access, and can change or block us without notice. We accept that for a low-traffic personal site, and keep all provider knowledge inside one adapter behind a quote port that speaks in timestamps and prices, so replacing the source touches one file.

## Considered Options

- **Paid market data (roughly $10 to $30 a month)**: the only fully sanctioned route to real-time intraday data, rejected as out of proportion for a page loaded a few times a day.
- **Free tiers of Alpaca, Twelve Data, Alpha Vantage, Massive, Finnhub, FMP, Tiingo, Stooq**: each lacks free intraday bars, extended hours, or permission to display the data. Alpaca is the nearest workable one if both unofficial sources fail.

## Consequences

- Robinhood's response describes its own chart UI: positions from 0 to 1 with display labels instead of timestamps. The adapter converts these, and a redesign on their side can break it.
- A `just` recipe that calls the live endpoint exists outside `just check` to detect such breakage.
