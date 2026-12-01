# Homepage: personal site of public utility Pages, served by one Cloudflare Worker.
# Run `just` with no args to list recipes.

set shell := ["bash", "-uc"]

# Default: show available recipes
default:
    @just --list

# Install dependencies
install:
    bun install

# The gate: everything that must pass before a commit
check: fmt-check test lint typecheck

# Run the offline test suite
test *ARGS:
    bun test test/ {{ARGS}}

# Call the live quote endpoints to detect upstream changes (network; not part of check)
live:
    bun test live/

lint:
    bunx biome lint --error-on-warnings .

fmt:
    bunx biome format --write .

fmt-check:
    bunx biome format .

typecheck:
    bunx tsc --noEmit

# Bundle the browser script and copy htmx into public/
build:
    bun run scripts/buildClient.ts

# Serve the site locally
serve: build
    bunx wrangler dev

# Deploy the Worker and its static assets to Cloudflare
deploy: check
    bunx wrangler deploy

# Install the pre-commit hook that runs the gate
install-hooks:
    printf '#!/usr/bin/env bash\nexec just check\n' > .git/hooks/pre-commit
    chmod +x .git/hooks/pre-commit

clean:
    rm -rf node_modules .wrangler public/hover.js public/htmx.min.js
