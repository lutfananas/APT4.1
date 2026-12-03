#!/usr/bin/env bash
# Build statis (Cloudflare Pages) untuk aptunita:
# - rute API Next (src/app/api/**) tidak bisa diekspor statis, jadi dimintas sementara;
#   API produksi disediakan Pages Functions di functions/api/**.
# - folder API selalu dikembalikan (trap EXIT), apapun hasil build.
set -euo pipefail
cd "$(dirname "$0")/.."

API_DIR="src/app/api"
STASH="/tmp/aptunita-api-stash.$$"

restore() {
  if [ -d "$STASH" ] && [ ! -d "$API_DIR" ]; then
    mv "$STASH" "$API_DIR"
    echo "API routes dikembalikan ke $API_DIR"
  fi
}
trap restore EXIT

if [ -d "$API_DIR" ]; then
  mv "$API_DIR" "$STASH"
  echo "API routes dimintas sementara untuk export statis..."
fi

STATIC_EXPORT=1 npx next build
echo "Build statis selesai: out/"
