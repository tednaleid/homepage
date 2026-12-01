# Pages are server-rendered with state in query parameters

A single Cloudflare Worker renders each Page as HTML (charts as inline SVG) and serves the static assets, and all view state lives in query parameters. Ted's other web projects are client-rendered static sites on GitHub Pages with state in the URL hash; this one differs because Pages need server-side fetches that the browser cannot make cross-origin, and query parameters reach the server while the hash does not.

Navigation is ordinary links, with htmx `hx-boost` to swap without a full reload. Client script is limited to transient pointer behaviour such as the chart hover readout, which is deliberately not in the URL.

## Considered Options

- **GitHub Pages plus a separate API Worker** (the grimdawn-devotions layout): rejected because it needs CORS configuration and two deploys for no benefit here.
- **Client rendering from a JSON API**: rejected because the URL already fully describes the response, so rendering it on the server needs no client state layer.
