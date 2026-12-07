#!/usr/bin/env python3
"""Pasang secret CLOUDFLARE_API_TOKEN untuk GitHub Actions pada repo lutfananas/APT4.1.

Nilai di-encrypt dengan sealed box libsodium memakai public key Actions milik repo,
sehingga token tidak pernah dikirim dalam bentuk terbuka ke GitHub.
"""
import base64, json, os, urllib.request
from nacl import encoding, public

REPO = 'lutfananas/APT4.1'
SECRET_NAME = 'CLOUDFLARE_API_TOKEN'
# Token TIDAK ditulis di berkas ini (GitHub push protection menolak commit berisi
# token mentah). Jalankan dengan:  CF_TOKEN=... GH_PAT=... python3 scripts/set_cf_secret.py
CLOUDFLARE_TOKEN = os.environ['CF_TOKEN']
GH_PAT = os.environ['GH_PAT']


def api(path, method='GET', payload=None):
    req = urllib.request.Request(f'https://api.github.com/repos/{REPO}/{path}', method=method)
    req.add_header('Authorization', f'token {GH_PAT}')
    req.add_header('Accept', 'application/vnd.github+json')
    req.add_header('X-GitHub-Api-Version', '2022-11-28')
    data = json.dumps(payload).encode() if payload is not None else None
    with urllib.request.urlopen(req, data=data) as r:
        body = r.read().decode()
        return json.loads(body) if body else {}


pk = api('actions/secrets/public-key')
print('key_id repo:', pk['key_id'])
k = public.PublicKey(pk['key'].encode(), encoding.Base64Encoder())
sealed = public.SealedBox(k).encrypt(CLOUDFLARE_TOKEN.encode())
api(f'actions/secrets/{SECRET_NAME}', 'PUT', {
    'encrypted_value': base64.b64encode(sealed).decode(),
    'key_id': pk['key_id'],
})
print(f'OK: secret {SECRET_NAME} terpasang di {REPO}')
