// ABOUTME: The HTML shell shared by every Page: head, stylesheet, scripts, and navigation without full reloads.
// ABOUTME: Pages supply a title and a body; the shell keeps them out of search indexes.
import { escapeHtml } from "./html";

export function renderLayout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/styles.css">
<script src="/htmx.min.js" defer></script>
<script src="/hover.js" type="module"></script>
</head>
<body hx-boost="true">
${body}
</body>
</html>
`;
}

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
