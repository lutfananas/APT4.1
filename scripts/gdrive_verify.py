#!/usr/bin/env python3
"""Verifikasi penuh struktur folder APT UNITA 2027 sesuai mapping lokal."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gdrive_lib  # noqa: E402

m = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gdrive_folders.json'),
                   encoding='utf-8'))
root_id = m['root']['id']

# level 1: root
kids = gdrive_lib.list_children(root_id)
harapan = {'LKPT'} | {k['name'] for k in m['kriteria']} | ({m['umum']['name']} if m.get('umum') else set())
hilang = harapan - set(kids)
print(f'root: {len(kids)} folder anak, hilang={hilang or "tidak ada"}')

# level 2: LKPT
lk = gdrive_lib.list_children(m['lkpt']['id'])
ok_l = all(t['name'] in lk and lk[t['name']] == t['id'] for t in m['lkpt']['tables'])
print(f'LKPT: {len(lk)} tabel, cocok mapping={ok_l}')

# level 2-4: kriteria -> butir -> Bukti Dukung
tot_b = tot_bd = 0
for k in m['kriteria']:
    ckids = gdrive_lib.list_children(k['id'])
    n_ok = n_bd = 0
    for b in k['butir']:
        nm = b['folder']['name']
        if nm in ckids and ckids[nm] == b['folder']['id']:
            n_ok += 1
            g = gdrive_lib.list_children(b['folder']['id'])
            if g.get('Bukti Dukung') == b['bukti_dukung_id']:
                n_bd += 1
    tot_b += n_ok
    tot_bd += n_bd
    print(f'{k["name"]}: {len(k["butir"])} butir, folder cocok={n_ok}, Bukti Dukung terverifikasi={n_bd}')

print(f'TOTAL: butir cocok={tot_b}/65, folder Bukti Dukung cocok={tot_bd}/65')
print('SEMUA OK' if (not hilang and ok_l and tot_b == 65 and tot_bd == 65) else 'ADA MASALAH!')
