#!/usr/bin/env bash
# Uji refresh token Google OAuth (baru vs lama) — hanya mencetak status, tidak mencetak token.
# Kredensial diambil dari env agar tidak ada rahasia di dalam berkas:
#   GOOGLE_CLIENT_ID=… GOOGLE_CLIENT_SECRET=… RT_BARU=… RT_LAMA=… bash scripts/uji_refresh_token.sh
set -uo pipefail
CLIENT_ID="${GOOGLE_CLIENT_ID:?GOOGLE_CLIENT_ID belum di-set}"
CLIENT_SECRET="${GOOGLE_CLIENT_SECRET:?GOOGLE_CLIENT_SECRET belum di-set}"

test_rt () {
  local label="$1" rt="$2"
  local out
  out=$(curl -sS -o /tmp/rt_test.json -w '%{http_code}' -X POST 'https://oauth2.googleapis.com/token' \
    --data-urlencode 'client_id='"$CLIENT_ID" \
    --data-urlencode 'client_secret='"$CLIENT_SECRET" \
    --data-urlencode 'refresh_token='"$rt" \
    --data-urlencode 'grant_type=refresh_token') || { echo "$label: curl gagal"; return; }
  local err scope
  err=$(python3 -c "import json;d=json.load(open('/tmp/rt_test.json'));print(d.get('error','OK')+' | '+d.get('error_description','token diterima'))" 2>/dev/null || echo 'parse gagal')
  scope=$(python3 -c "import json;print(json.load(open('/tmp/rt_test.json')).get('scope',''))" 2>/dev/null || echo '')
  echo "$label: HTTP $out — $err"
  [ -n "$scope" ] && echo "$label: scope=$scope"
  rm -f /tmp/rt_test.json
}

if [ -n "${RT_BARU:-}" ]; then test_rt "TOKEN-BARU" "$RT_BARU"; fi
if [ -n "${RT_LAMA:-}" ]; then test_rt "TOKEN-LAMA" "$RT_LAMA"; fi
