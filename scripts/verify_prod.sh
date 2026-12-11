#!/usr/bin/env bash
# Verifikasi produksi aptunita.pages.dev setelah deploy fitur upload Drive.
set -uo pipefail
BASE="https://aptunita.pages.dev"
ok=0; fail=0
cek() { # nama, kode yang diharapkan, kode aktual
  if [ "$3" = "$2" ]; then echo "✓ $1 (HTTP $3)"; ok=$((ok+1))
  else echo "✗ $1 — harap $2, dapat $3"; fail=$((fail+1)); fi
}

cek "Situs utama"                  200 "$(curl -s -o /dev/null -w '%{http_code}' $BASE/)"
cek "API state (fungsi lama)"      401 "$(curl -s -o /dev/null -w '%{http_code}' $BASE/api/state)"
cek "POST /api/upload tanpa login" 401 "$(curl -s -o /dev/null -w '%{http_code}' -X POST $BASE/api/upload)"
cek "DELETE /api/upload tanpa login" 401 "$(curl -s -o /dev/null -w '%{http_code}' -X DELETE $BASE/api/upload -H 'content-type: application/json' -d '{}')"

# Isi respons POST tanpa login harus JSON "Belum masuk" (bukan error lain)
body=$(curl -s -X POST $BASE/api/upload)
echo "  body POST: $body"
echo "== Hasil: $ok OK, $fail gagal =="
[ "$fail" = "0" ]
