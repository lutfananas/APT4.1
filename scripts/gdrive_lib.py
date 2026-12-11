#!/usr/bin/env python3
"""Library kecil untuk Google Drive API v3 (OAuth2 refresh-token flow).

Kredensial dibaca dari /home/z/my-project/.env.google (tidak pernah di-commit).
Access token di-cache 55 menit di scripts/.gdrive_token_cache.json (di-gitignore).
"""
import json
import os
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_PATH = os.path.join(ROOT, '.env.google')
CACHE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.gdrive_token_cache.json')


def load_env() -> dict:
    env = {}
    with open(ENV_PATH) as f:
        for line in f:
            line = line.strip()
            if '=' in line and not line.startswith('#'):
                k, v = line.split('=', 1)
                env[k.strip()] = v.strip()
    return env


def get_access_token(force=False) -> str:
    """Access token dari refresh token; cache 55 menit."""
    if not force and os.path.exists(CACHE_PATH):
        c = json.load(open(CACHE_PATH))
        if c.get('exp', 0) > time.time() + 60:
            return c['token']
    env = load_env()
    data = urllib.parse.urlencode({
        'client_id': env['GOOGLE_CLIENT_ID'],
        'client_secret': env['GOOGLE_CLIENT_SECRET'],
        'refresh_token': env['GOOGLE_REFRESH_TOKEN'],
        'grant_type': 'refresh_token',
    }).encode()
    req = urllib.request.Request('https://oauth2.googleapis.com/token', data=data, method='POST')
    with urllib.request.urlopen(req, timeout=30) as r:
        tok = json.loads(r.read())
    assert 'access_token' in tok, f'gagal refresh: {tok}'
    json.dump({'token': tok['access_token'], 'exp': time.time() + tok.get('expires_in', 3600) - 300},
              open(CACHE_PATH, 'w'))
    return tok['access_token']


def drive_api(path: str, method='GET', params: dict = None, body: dict = None, raw: bytes = None,
              content_type: str = None):
    """Panggil Drive API v3. Return JSON (atau dict kosong utk 204)."""
    qs = ''
    if params:
        qs = '?' + urllib.parse.urlencode(params)
    url = f'https://www.googleapis.com/drive/v3/{path}{qs}'
    data = None
    headers = {'Authorization': f'Bearer {get_access_token()}'}
    if body is not None:
        data = json.dumps(body).encode()
        headers['Content-Type'] = 'application/json'
    elif raw is not None:
        data = raw
        headers['Content-Type'] = content_type or 'application/octet-stream'
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            b = r.read()
            return json.loads(b) if b else {}
    except urllib.error.HTTPError as e:
        print(f'HTTP {e.code}: {e.read().decode()[:300]}')
        raise


def about_me() -> dict:
    return drive_api('about', params={'fields': 'user,storageQuota'})


def list_children(parent_id: str, name: str = None) -> dict:
    """Folder anak langsung (tidak di-trash), filter nama opsional → {nama: id}."""
    q = [f"'{parent_id}' in parents", "mimeType='application/vnd.google-apps.folder'", 'trashed=false']
    if name:
        q.append(f"name='{name}'")
    res = drive_api('files', params={'q': ' and '.join(q), 'fields': 'files(id,name)',
                                     'pageSize': 200})
    return {f['name']: f['id'] for f in res.get('files', [])}


def mkdir(name: str, parent_id: str = None) -> str:
    """Buat folder (atau kembalikan ID jika sudah ada di parent). Idempoten."""
    q = [f"name='{name}'", "mimeType='application/vnd.google-apps.folder'", 'trashed=false']
    if parent_id:
        q.append(f"'{parent_id}' in parents")
    res = drive_api('files', params={'q': ' and '.join(q), 'fields': 'files(id,name)', 'pageSize': 5})
    if res.get('files'):
        return res['files'][0]['id']
    body = {'name': name, 'mimeType': 'application/vnd.google-apps.folder'}
    if parent_id:
        body['parents'] = [parent_id]
    f = drive_api('files', method='POST', body=body, params={'fields': 'id,name'})
    return f['id']
