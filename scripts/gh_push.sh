#!/usr/bin/env bash
# Push main ke GitHub memakai PAT dari env (token tidak ditulis permanen ke disk).
# Pemakaian: GH_PAT=ghp_xxx bash scripts/gh_push.sh
set -euo pipefail
: "${GH_PAT:?GH_PAT belum di-set}"
cd "$(dirname "$0")/.."
git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:${GH_PAT}@github.com/lutfananas/APT4.1.git"
git push origin main
git remote remove origin
echo "Push selesai."
