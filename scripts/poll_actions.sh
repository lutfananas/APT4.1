#!/usr/bin/env bash
# Pantau run GitHub Actions terbaru (branch main) pada lutfananas/APT4.1 sampai selesai.
# Jalankan:  GH_PAT=... bash scripts/poll_actions.sh   (token tidak ditulis di berkas ini)
set -euo pipefail
: "${GH_PAT:?GH_PAT belum diset}"
for i in $(seq 1 16); do
  sleep 30
  JSON=$(curl -s -H "Authorization: token $GH_PAT" \
    "https://api.github.com/repos/lutfananas/APT4.1/actions/runs?per_page=1&branch=main")
  LINE=$(printf '%s' "$JSON" | python3 -I -c '
import json,sys
d=json.load(sys.stdin)
r=(d.get("workflow_runs") or [{}])[0]
print(r.get("id"), "|", r.get("status"), "|", r.get("conclusion"), "|", r.get("run_started_at","")[:16])')
  echo "[poll $i] $LINE"
  case "$LINE" in *completed*) exit 0;; esac
done
echo "WAKTU HABIS: run belum selesai dalam ~8 menit"
exit 1
