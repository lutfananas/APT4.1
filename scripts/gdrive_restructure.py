#!/usr/bin/env python3
"""Restrukturisasi folder Google Drive 'APT UNITA 2027' (idempoten).

Perubahan atas struktur awal:
  1. Rename 6 folder kriteria -> skema baru (ID dipertahankan):
       K1 Budaya Mutu          -> K1 BUDAYA MUTU
       K2 Relevansi Pendidikan -> K21 PENDIDIKAN
       K3 Relevansi Penelitian -> K22 PENELITIAN
       K4 Relevansi PkM        -> K23 PENGABDIAN
       K5 Akuntabilitas        -> K3 AKUNTABILITAS
       K6 Diferensiasi Misi    -> K4 DIFERENSIASI MISI
  2. Folder 'LKPT' baru di root; L01..L24 dipindah ke dalamnya (reparent, ID tetap).
  3. Di dalam tiap kriteria: subfolder 'Butir {kode} {nama}' (65 butir, dari
     src/data/accreditation.json INS) + folder 'Bukti Dukung' di dalamnya.
  4. Mapping baru disimpan ke scripts/gdrive_folders.json.

Pemakaian: python3 -I scripts/gdrive_restructure.py
"""
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gdrive_lib  # noqa: E402

MAP_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gdrive_folders.json')

RENAME = {  # code lama (mapping awal) -> (nama baru, nama lama utk fallback)
    'K1': ('K1 BUDAYA MUTU', 'K1 Budaya Mutu'),
    'K2': ('K21 PENDIDIKAN', 'K2 Relevansi Pendidikan'),
    'K3': ('K22 PENELITIAN', 'K3 Relevansi Penelitian'),
    'K4': ('K23 PENGABDIAN', 'K4 Relevansi PkM'),
    'K5': ('K3 AKUNTABILITAS', 'K5 Akuntabilitas'),
    'K6': ('K4 DIFERENSIASI MISI', 'K6 Diferensiasi Misi'),
}
KRITA_MAP = {  # nilai kriteria di INS -> kode folder baru
    'Budaya Mutu': 'K1',
    'Relevansi Pendidikan': 'K21',
    'Relevansi Penelitian': 'K22',
    'Relevansi PkM': 'K23',
    'Akuntabilitas': 'K3',
    'Diferensiasi Misi': 'K4',
}


def patch(file_id: str, body: dict):
    """PATCH metadata file/folder Drive."""
    req = urllib.request.Request(
        f'https://www.googleapis.com/drive/v3/files/{file_id}',
        data=json.dumps(body).encode(), method='PATCH',
        headers={'Authorization': f'Bearer {gdrive_lib.get_access_token()}',
                 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b'{}')


def move(file_id: str, add_parent: str, remove_parent: str):
    """Reparent via QUERY PARAMS — addParents/removeParents bukan field body
    (Drive API v3 mengabaikannya di body: 200 OK tanpa efek)."""
    import urllib.parse
    qs = urllib.parse.urlencode({'addParents': add_parent, 'removeParents': remove_parent,
                                 'fields': 'id,parents'})
    req = urllib.request.Request(
        f'https://www.googleapis.com/drive/v3/files/{file_id}?{qs}',
        data=b'{}', method='PATCH',
        headers={'Authorization': f'Bearer {gdrive_lib.get_access_token()}',
                 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b'{}')


def get_meta(file_id: str):
    return gdrive_lib.drive_api('files/' + file_id, params={'fields': 'id,name,parents'})


def butir_nama(kode, nama):
    s = ' '.join(nama.split())
    if len(s) > 72:
        s = s[:72].rsplit(' ', 1)[0].rstrip(' ,;:')
    return f'Butir {kode} {s}'


def main():
    old = json.load(open(MAP_PATH, encoding='utf-8'))
    root_id = old['root']['id']
    if 'folders' in old:  # bentuk awal (setup)
        folders = old['folders']
    else:  # bentuk baru (restructure pernah dijalankan)
        folders = [dict(t) for t in old['lkpt']['tables']]
        folders += [{'code': k['code'], 'name': k['name'], 'id': k['id']} for k in old['kriteria']]
        if old.get('umum'):
            folders.append(dict(old['umum'], code='UMUM'))
    old['folders'] = folders  # samakan bentuk utk kode downstream
    old_folders = {f['code']: f for f in folders}

    print('== 1. Rename folder kriteria (ID dipertahankan)...')
    kr = {}  # kode baru -> id
    for code_old, (nama_baru, nama_lama) in RENAME.items():
        if code_old not in old_folders:
            continue  # mapping sudah bentuk baru
        fid = old_folders[code_old]['id']
        meta = get_meta(fid)
        if meta['name'] == nama_baru:
            print(f'   sudah benar: {nama_baru}')
        elif meta['name'] == nama_lama:
            patch(fid, {'name': nama_baru})
            print(f'   {meta["name"]} -> {nama_baru}')
        else:
            # nama saat ini bukan milik skema lama maupun baru —
            # kode bentrok dengan kode baru (mis. K3/K4), JANGAN disentuh
            print(f'   lewati (bukan skema lama): {meta["name"]}')
        kr[code_old] = fid
    # kode baru -> id
    if 'kriteria' in old:
        kr_new = {k['code']: k['id'] for k in old['kriteria']}
    else:
        kr_new = {'K1': kr['K1'], 'K21': kr['K2'], 'K22': kr['K3'],
                  'K23': kr['K4'], 'K3': kr['K5'], 'K4': kr['K6']}

    print('== 2. Folder LKPT + pindahkan L01-L24...')
    lkpt_id = old['lkpt']['id'] if 'lkpt' in old else gdrive_lib.mkdir('LKPT', parent_id=root_id)
    moved = 0
    for f in old['folders']:
        if not f['code'].startswith('L') or not f['code'][1:].isdigit():
            continue
        meta = get_meta(f['id'])
        if lkpt_id in meta.get('parents', []):
            continue
        move(f['id'], lkpt_id, root_id)
        moved += 1
    print(f'   LKPT={lkpt_id}; dipindah {moved} tabel (24 total)')

    print('== 3. Subfolder Butir 1-65 + Bukti Dukung per butir...')
    d = json.load(open(os.path.join(gdrive_lib.ROOT, 'src/data/accreditation.json'), encoding='utf-8'))
    kr_folders = []  # struktur mapping baru
    n_butir = n_bukti = 0
    for code_new, k_name in [('K1', 'K1 BUDAYA MUTU'), ('K21', 'K21 PENDIDIKAN'),
                             ('K22', 'K22 PENELITIAN'), ('K23', 'K23 PENGABDIAN'),
                             ('K3', 'K3 AKUNTABILITAS'), ('K4', 'K4 DIFERENSIASI MISI')]:
        kr_id = kr_new[code_new]
        entry = {'code': code_new, 'name': k_name, 'id': kr_id, 'parentId': root_id, 'butir': []}
        for b in d['INS']:
            if KRITA_MAP[b['kriteria']] != code_new:
                continue
            nama_f = butir_nama(b['kode'], b['nama'])
            bid = gdrive_lib.mkdir(nama_f, parent_id=kr_id)
            bk_id = gdrive_lib.mkdir('Bukti Dukung', parent_id=bid)
            entry['butir'].append({'kode': b['kode'], 'folder': {'name': nama_f, 'id': bid},
                                   'bukti_dukung_id': bk_id})
            n_butir += 1
            n_bukti += 1
            print(f'   {k_name}: {nama_f} ✓')
        kr_folders.append(entry)

    lkpt_tables = [f for f in old['folders'] if f['code'].startswith('L') and f['code'][1:].isdigit()]
    mapping = {
        'root': old['root'],
        'lkpt': {'name': 'LKPT', 'id': lkpt_id, 'parentId': root_id,
                 'tables': [{**t, 'parentId': lkpt_id} for t in lkpt_tables]},
        'kriteria': kr_folders,
        'umum': next((f for f in old['folders'] if f['code'] == 'UMUM'), None),
    }
    json.dump(mapping, open(MAP_PATH, 'w'), ensure_ascii=False, indent=1)
    print(f'== Mapping baru tersimpan: {MAP_PATH}')
    print(f'== Ringkasan: 6 kriteria | 65 butir + 65 folder Bukti Dukung | LKPT + 24 tabel')
    print(f'   Root: https://drive.google.com/drive/folders/{root_id}')


if __name__ == '__main__':
    main()
