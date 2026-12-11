#!/usr/bin/env python3
"""Buat struktur folder Google Drive 'APT UNITA 2027' (idempoten — aman diulang).

Struktur (di-generate dari data aplikasi, bukan hardcode):
  APT UNITA 2027/
    ├─ L01 Akreditasi program studi (butir 4)          ← 24 tabel LKPT
    ├─ ... (L01–L24, sesuai src/data/accreditation.json)
    ├─ K1 Budaya Mutu … K6 Diferensiasi Misi           ← 6 kriteria (bukti umum)
    └─ Lain-lain (dokumen umum)

Mapping ID folder disimpan ke scripts/gdrive_folders.json (tanpa kredensial,
aman di-commit — dipakai rework upload aplikasi).

Pemakaian: python3 -I scripts/gdrive_setup_folders.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gdrive_lib  # noqa: E402

ROOT_NAME = 'APT UNITA 2027'
MAP_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gdrive_folders.json')


def folder_list():
    """Daftar (kode, nama folder) dari data aplikasi."""
    d = json.load(open(os.path.join(gdrive_lib.ROOT, 'src/data/accreditation.json'), encoding='utf-8'))
    items = []
    for t in d['LKPT']:
        kode, judul, butir = t[0], t[2], t[3]
        items.append((kode, f'{kode} {judul} (butir {butir})'))
    kr_names = ['Budaya Mutu', 'Relevansi Pendidikan', 'Relevansi Penelitian',
                'Relevansi PkM', 'Akuntabilitas', 'Diferensiasi Misi']
    for i, nama in enumerate(kr_names, 1):
        items.append((f'K{i}', f'K{i} {nama}'))
    items.append(('UMUM', 'Lain-lain (dokumen umum)'))
    return items


def main():
    print('== Verifikasi koneksi Drive...')
    a = gdrive_lib.about_me()
    u = a['user']
    q = a.get('storageQuota', {})
    lim = int(q.get('limit', 0)) / 1e9
    us = int(q.get('usage', 0)) / 1e9
    print(f'akun Drive : {u.get("displayName")} <{u.get("emailAddress")}>')
    print(f'kuota      : {us:.1f} GB terpakai / {lim:.1f} GB')

    # cari/buat root (mkdir idempoten: kembalikan ID bila sudah ada)
    root_id = gdrive_lib.mkdir(ROOT_NAME, parent_id=None)
    print(f'root       : {ROOT_NAME} -> {root_id}')

    mapping = {'root': {'name': ROOT_NAME, 'id': root_id}, 'folders': []}
    items = folder_list()
    print(f'== Membuat {len(items)} subfolder (idempoten)...')
    for kode, nama in items:
        fid = gdrive_lib.mkdir(nama, parent_id=root_id)
        mapping['folders'].append({'code': kode, 'name': nama, 'id': fid, 'parentId': root_id})
        print(f'  {nama} -> {fid}')

    json.dump(mapping, open(MAP_PATH, 'w'), ensure_ascii=False, indent=1)
    print(f'== Mapping tersimpan: {MAP_PATH}')
    print(f'== SELESAI: root + {len(items)} subfolder siap')
    print(f'   Link root: https://drive.google.com/drive/folders/{root_id}')


if __name__ == '__main__':
    main()
