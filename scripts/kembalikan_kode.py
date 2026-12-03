#!/usr/bin/env python3
"""Kembalikan penomoran INS ke skema 1-39 (sub-kode 12A/18C/22A/28C/29B dst.)
sekaligus menyelesaikan penyesuaian daftar LKPT dan referensi tabel.

Konten aspek/ambang_u/sumber_data TIDAK diubah — tetap teks Lampiran 3c yang
baru. Yang dikembalikan hanya kode + referensi silang yang sempat direnumber.

Perbaikan LKPT tambahan (mengikuti Lampiran 4b 2026):
- L06 (II-1.A.3 Guru besar prodi doktor) -> butir 7C  (bukan 11)
- L17 (II-1.D.3 Keterserapan/waktu tunggu lulusan) -> butir 15A (bukan '15C')
- L21/L22 'Tabel 22a/22b' -> 'Tabel 22' (guide 2026: satu tabel gabungan)
- L02 catatan ambang rasio '20 dan 40' -> '15 dan 40'
"""
import json, re

APP = '/home/z/my-project/src/data/accreditation.json'

# peta balik: kode_baru -> kode_lama
REV = {'11A': '11', '11B': '12A', '11C': '12B', '11D': '12C',
       '17C': '18A', '17D': '18B', '17E': '18C',
       '21C': '22A', '21D': '22B',
       '27C': '28A', '27D': '28B', '27E': '28C', '27F': '29A', '27G': '29B'}
TOKEN_RE = re.compile(
    '(?<![0-9A-Za-z])(' + '|'.join(REV) + ')(?![0-9A-Za-z])')

data = json.load(open(APP, encoding='utf-8'))
n_kode, n_ref = 0, 0

def rev_text(t):
    global n_ref
    t2 = TOKEN_RE.sub(lambda m: REV[m.group(1)], t)
    if t2 != t:
        n_ref += 1
    return t2

for it in data['INS']:
    if 'kode_lama' in it:
        it['kode'] = it['kode_lama']
        del it['kode_lama']
        n_kode += 1
    for f in ('tanya', 'kunci', 'bukti_saran'):
        if f in it and isinstance(it[f], list):
            it[f] = [rev_text(x) for x in it[f]]
    if 'kerangka' in it:
        it['kerangka'] = rev_text(it['kerangka'])
    # referensi nomor tabel lama 22a/22b -> 22
    if 'tabel_lkpt' in it and isinstance(it['tabel_lkpt'], str):
        it['tabel_lkpt'] = re.sub(r'\b22[ab]\b', '22', it['tabel_lkpt'])
    if 'bukti_saran' in it:
        it['bukti_saran'] = [re.sub(r'\bLKPT 22[ab]\b', 'LKPT 22', x)
                             for x in it.get('bukti_saran', [])]

for p in data['BUKTI_PETA']:
    p['butir'] = [rev_text(k) for k in p['butir']]

for row in data['LKPT']:
    row[3] = rev_text(str(row[3]))

# --- penyesuaian eksplisit LKPT ---
def find_lkpt(kode):
    return next(r for r in data['LKPT'] if r[0] == kode)

find_lkpt('L06')[3] = '7C'
find_lkpt('L17')[3] = '15A'
l21, l22 = find_lkpt('L21'), find_lkpt('L22')
l21[1] = 'Tabel 22'
l21[2] = 'Karya dosen tetap terekognisi/diterapkan masyarakat (hasil penelitian)'
l22[1] = 'Tabel 22'
l22[2] = 'Karya dosen tetap terekognisi/diterapkan masyarakat (hasil PkM)'
for row in data['LKPT']:
    for i, c in enumerate(row):
        if isinstance(c, str):
            row[i] = c.replace('di antara 20 dan 40', 'di antara 15 dan 40')

json.dump(data, open(APP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# --- validasi ---
d = json.load(open(APP, encoding='utf-8'))
ins = d['INS']
kodes = [it['kode'] for it in ins]
kset = set(kodes)
hang = []
for p in d['BUKTI_PETA']:
    for k in p['butir']:
        if k not in kset:
            hang.append('BUKTI_PETA:' + k)
for r in d['LKPT']:
    if str(r[3]) not in kset:
        hang.append(f'LKPT {r[0]}:{r[3]}')
blob = json.dumps(d, ensure_ascii=False)
left = [p for p in ('"kode_lama"', '11B', '17E', '21C', '27E', '22a', '22b',
                    '20 dan 40', 'DTJA') if p in blob]
print(f'kode dikembalikan: {n_kode} | referensi dibalikkan: {n_ref}')
print('INS:', len(ins), '| unik:', len(kset))
print('contoh kode:', [it['kode'] for it in ins if it['kode'] in
                       ('11', '12A', '18C', '22A', '28C', '29B', '39')])
print('ref menggantung:', hang or 'TIDAK ADA')
print('sisa pola baru/lama yang tak diinginkan:', left or 'BERSIH')
