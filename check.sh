#!/bin/sh
# Everything that must pass before a commit goes out.
set -e
cd "$(dirname "$0")"
npx tsc --noEmit
npx vitest run
npx vite build
