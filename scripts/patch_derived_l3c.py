#!/usr/bin/env python3
"""Patch angka/rumus pada field turunan agar konsisten dengan ambang baru
Lampiran 3c (kelanjutan selaraskan_l3c.py).

- 6C  : ambang rasio RM/DT 20 -> 15 (kunci + kerangka)
- 11A : metrik DTJA -> DJTA (= GB + Lektor Kepala) di kerangka
- 4   : buang klaim ambang '100% prodi terakreditasi' (tak ada di aturan baru),
        ganti kunci pembagi dengan aturan Terakreditasi Pertama/Sementara
- 23A/23B/21C/21D: Tabel 22a/22b -> Tabel 22; kunci 23B: (RRD+RHKI) gabungan >= 100%
"""
import json, re

APP = '/home/z/my-project/src/data/accreditation.json'

data = json.load(open(APP, encoding='utf-8'))
ins = {it['kode']: it for it in data['INS']}
n_patch = 0


def patch_text(it, field, old, new, required=True):
    global n_patch
    if field not in it:
        return
    if isinstance(it[field], list):
        for i, v in enumerate(it[field]):
            if old in v:
                it[field][i] = v.replace(old, new)
                n_patch += 1
                return
        if required:
            print(f'!! {it["kode"]} {field}[i]: "{old[:50]}" tidak ketemu')
    else:
        if old in it[field]:
            it[field] = it[field].replace(old, new)
            n_patch += 1
        elif required:
            print(f'!! {it["kode"]} {field}: "{old[:50]}" tidak ketemu')


def patch_regex(it, field, pattern, repl):
    global n_patch
    if isinstance(it[field], list):
        it[field] = [re.sub(pattern, repl, v) for v in it[field]]
    else:
        before = it[field]
        it[field] = re.sub(pattern, repl, it[field])
        if before != it[field]:
            n_patch += 1


# --- 6C: 20 -> 15 ---
it = ins['6C']
patch_text(it, 'kunci', 'di antara 20 dan 40', 'di antara 15 dan 40')
patch_regex(it, 'kerangka', r'20–40|20-40', '15–40')
patch_regex(it, 'kerangka', r'20 < X < 40', '15 < X < 40')

# --- 11A: DTJA -> DJTA ---
patch_regex(ins['11A'], 'kerangka', r'\bDTJA\b', 'DJTA')

# --- 4: kunci pembagi + kalimat ambang ---
patch_text(ins['4'], 'kunci',
           'Tidak boleh ada prodi tidak terakreditasi atau kedaluwarsa.',
           'PS berstatus Terakreditasi Pertama/Sementara tidak dihitung sebagai pembagi.')
patch_text(ins['4'], 'kerangka',
           'Ambang Unggul: 100% prodi terakreditasi; prodi ≤10 atau ≥40 minimal 20% Unggul/A, 10–40 prodi minimal 15% (syarat perlu).',
           'Ambang Unggul: prodi ≤10 atau ≥40 minimal 20% Unggul/A; prodi 10–40 minimal 15%; PS berstatus Terakreditasi Pertama/Sementara tidak menjadi pembagi (syarat perlu).')

# --- 23B: kunci gabungan + Tabel 22 ---
patch_text(ins['23B'], 'kunci',
           'RRD ≥ 100% dan RHKI ≥ 100% terhadap jumlah dosen tetap.',
           'Gabungan RRD + RHKI ≥ 100% terhadap jumlah dosen tetap.')
patch_text(ins['23B'], 'bukti_saran', 'Tabel LKPT 21 dan 22b', 'Tabel LKPT 21 dan 22')

# --- Tabel 22a/22b -> 22 pada butir terkait ---
for k in ('23A', '23B', '21C', '21D'):
    for f in ('tanya', 'kunci', 'bukti_saran', 'kerangka'):
        if f in ins[k]:
            patch_regex(ins[k], f, r'\b22a\b', '22')
            patch_regex(ins[k], f, r'\b22b\b', '22')

json.dump(data, open(APP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'Patch diterapkan: {n_patch}')

# --- sisa inkonsistensi ---
sisa = []
for it in data['INS']:
    blob = json.dumps({k: it[k] for k in ('tanya', 'kunci', 'bukti_saran', 'kerangka')
                       if k in it}, ensure_ascii=False)
    for pat in ('DTJA', '22a', '22b', 'rentang 20', '20 dan 40',
                '100% prodi terakreditasi;'):
        if pat in blob:
            sisa.append(f"{it['kode']}: {pat}")
print('Sisa inkonsistensi:', sisa or 'TIDAK ADA')
