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

# Publish the Worker and its static assets to Cloudflare without running the gate (CI runs it first)
publish:
    bunx wrangler deploy

# Run the gate, then publish to Cloudflare from this machine
deploy: check publish

# Install git pre-commit hook that runs all checks before each commit
install-hooks:
    #!/usr/bin/env bash
    set -euo pipefail
    hook=".git/hooks/pre-commit"
    cat > "$hook" << 'HOOK'
    #!/bin/sh
    just check
    HOOK
    chmod +x "$hook"
    echo "Installed pre-commit hook: $hook"

clean:
    rm -rf node_modules .wrangler public/hover.js public/htmx.min.js
