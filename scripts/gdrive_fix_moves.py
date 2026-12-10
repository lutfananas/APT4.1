#!/usr/bin/env python3
"""Perbaiki pemindahan L01-L24 ke folder LKPT.

Bug sebelumnya: addParents/removeParents dikirim sebagai body JSON, padahal di
Drive API v3 keduanya QUERY PARAMETER pada files.update — body diabaikan (200
tanpa efek). Di sini dikirim via query string.
"""
import json
import os
import sys
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gdrive_lib  # noqa: E402

MAP_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gdrive_folders.json')


def move(file_id: str, add_parent: str, remove_parent: str):
    """Reparent via query params (bukan body)."""
    qs = urllib.parse.urlencode({'addParents': add_parent, 'removeParents': remove_parent,
                                 'fields': 'id,parents'})
    req = urllib.request.Request(
        f'https://www.googleapis.com/drive/v3/files/{file_id}?{qs}',
        data=b'{}', method='PATCH',
        headers={'Authorization': f'Bearer {gdrive_lib.get_access_token()}',
                 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b'{}')


def main():
    m = json.load(open(MAP_PATH, encoding='utf-8'))
    root_id, lkpt_id = m['root']['id'], m['lkpt']['id']
    moved = skipped = 0
    for t in m['lkpt']['tables']:
        meta = gdrive_lib.drive_api('files/' + t['id'], params={'fields': 'parents'})
        if lkpt_id in meta.get('parents', []):
            skipped += 1
            continue
        res = move(t['id'], lkpt_id, root_id)
        ok = lkpt_id in res.get('parents', [])
        moved += 1
        print(f'  {t["name"]}: parents={res.get("parents")} {"✓" if ok else "✗ GAGAL"}')
    print(f'== dipindah {moved}, sudah di LKPT {skipped} (total {len(m["lkpt"]["tables"])})')


if __name__ == '__main__':
    main()
