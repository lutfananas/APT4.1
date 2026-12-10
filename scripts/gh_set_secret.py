#!/usr/bin/env python3
"""Pasang beberapa secret GitHub Actions sekaligus (encrypt libsodium sealed box).

Pemakaian:
  GH_PAT=ghp_xxx python3 scripts/gh_set_secret.py NAMA1=VALUE1 NAMA2=VALUE2 ...

Repo: lutfananas/APT4.1. Nilai tidak pernah ditulis ke disk/log — hanya di-enkripsi
dengan public key Actions dan dikirim ke API GitHub.
"""
import base64
import json
import os
import sys
import urllib.request
from nacl import encoding, public

REPO = 'lutfananas/APT4.1'


def api(path, method='GET', payload=None):
    req = urllib.request.Request(f'https://api.github.com/repos/{REPO}/{path}', method=method)
    req.add_header('Authorization', f"Bearer {os.environ['GH_PAT']}")
    req.add_header('Accept', 'application/vnd.github+json')
    req.add_header('X-GitHub-Api-Version', '2022-11-28')
    data = json.dumps(payload).encode() if payload is not None else None
    with urllib.request.urlopen(req, data=data) as r:
        body = r.read().decode()
        return json.loads(body) if body else {}


def main():
    items = [a.split('=', 1) for a in sys.argv[1:] if '=' in a]
    if not items:
        sys.exit('Pemakaian: GH_PAT=... python3 scripts/gh_set_secret.py NAMA=VALUE ...')
    pk = api('actions/secrets/public-key')
    k = public.PublicKey(pk['key'].encode(), encoding.Base64Encoder())
    sealed = public.SealedBox(k)
    for name, value in items:
        api(f'actions/secrets/{name}', 'PUT', {
            'encrypted_value': base64.b64encode(sealed.encrypt(value.encode())).decode(),
            'key_id': pk['key_id'],
        })
        print(f'OK: secret {name} terpasang di {REPO}')


if __name__ == '__main__':
    main()
