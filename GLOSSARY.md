# Homepage

A personal site of public utility Pages. Each Page shows whatever its URL asks for and holds nothing personal.

## Language

### Site

**Page**:
A self-contained utility view at its own path, whose entire visible state is defined by its query parameters.
_Avoid_: App, tool, dashboard, widget

### Stocks Page

**Symbol**:
The ticker that identifies a tradable security, such as VTI.
_Avoid_: Ticker, stock, instrument

**Card**:
The display of one Symbol on the Stocks Page: its name, current price, Day Change, Period Change, and chart.
_Avoid_: Tile, panel, row

**Period**:
The span of time the Stocks Page charts, chosen once and applied to every Card: 1D, 1W, 1M, 3M, YTD, 1Y, 5Y, or ALL.
_Avoid_: Time frame, range, interval

**Timeline**:
The horizontal time axis of a chart. Every Card on the Page shares the same Timeline, so a Symbol with less history than the Period is empty where it has no prices.
_Avoid_: X-axis, window

**Day Change**:
The difference between a Symbol's current price and its previous close, in dollars and percent. Shown on every Card whatever the Period.
_Avoid_: Today's change, daily change

**Period Change**:
The difference between a Symbol's current price and its price at the start of the Period, in dollars and percent.
_Avoid_: Range change, return

**Session**:
One of the four parts of a trading day: overnight, pre-market, regular, and after-hours.
_Avoid_: Market hours, trading window

**Extended Hours**:
Every Session other than the regular one. Drawn dimmer than the regular Session on a 1D chart.
_Avoid_: 24 hour market, night hours

**Listing Date**:
The first day a Symbol traded. A Card whose Symbol was listed after the start of the Timeline is empty before this date and measures its Period Change from it.
_Avoid_: IPO date, inception

**Reference Price**:
A price chosen for one Symbol, such as a purchase price, that its Card measures against on every Period in place of the price at the start of the Period.
_Avoid_: Cost basis, custom baseline, target
