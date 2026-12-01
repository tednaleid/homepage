// ABOUTME: Builds the browser assets into public/: bundles the hover script and copies htmx from node_modules.
// ABOUTME: Run by `just build` and by wrangler before it serves or deploys.
import { copyFile } from "node:fs/promises";

const result = await Bun.build({
  entrypoints: ["src/client/hover.ts"],
  outdir: "public",
  target: "browser",
  minify: true,
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
await copyFile("node_modules/htmx.org/dist/htmx.min.js", "public/htmx.min.js");
