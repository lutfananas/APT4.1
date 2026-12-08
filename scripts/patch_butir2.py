#!/usr/bin/env python3
"""Patch satu-satunya simpangan audit: ambang butir 2 — hapus kata 'pelaksanaan,'
(sisa salinan versi Terakreditasi) agar persis deskripsi pemenuhan buku Unggul.
Juga verifikasi pasca-patch (aspek & ambang r=1.000 untuk butir 2).
"""
import difflib
import json
import re

PATH = 'src/data/accreditation.json'
OLD = 'siklus penetapan, pelaksanaan, evaluasi, pengendalian dan peningkatan standar pendidikan tinggi'
NEW = 'siklus penetapan, evaluasi, pengendalian dan peningkatan standar pendidikan tinggi'

d = json.load(open(PATH, encoding='utf-8'))
hit = 0
for it in d['INS']:
    if it['kode'] == '2' and OLD in it['ambang_u']:
        it['ambang_u'] = it['ambang_u'].replace(OLD, NEW)
        hit += 1
print('patched:', hit)
assert hit == 1, 'teks sumber tidak ditemukan — patch gagal'

json.dump(d, open(PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('JSON disimpan')

# verifikasi
book = json.load(open('/tmp/pdf3c/l3c_unggul_v5.json'))
d2 = json.load(open(PATH, encoding='utf-8'))
ins = {i['kode']: i for i in d2['INS']}
SEC = re.compile(r'(?:^|(?<=\s))([A-D])\.\s*')
strip = lambda s: re.sub(r'\s+', ' ', SEC.sub(' ', re.sub(r'\s+', ' ', s or ''))).strip()
r_a = difflib.SequenceMatcher(None, strip(ins['2']['aspek']), strip(book['2']['aspek'])).ratio()
r_m = difflib.SequenceMatcher(None, strip(ins['2']['ambang_u']), strip(book['2']['deskripsi'])).ratio()
print(f'butir 2 pasca-patch: aspek r={r_a:.3f}, ambang r={r_m:.3f}')
assert r_m > 0.999, 'ambang butir 2 masih beda'
print('OK — butir 2 kini persis buku Unggul')
