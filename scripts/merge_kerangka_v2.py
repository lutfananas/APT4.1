#!/usr/bin/env python3
"""Merge template paragraf LED siap pakai (scripts/kerangka_v2/*.py) ke accreditation.json.

Validasi kualitas per butir:
- tepat 4 paragraf, tiap paragraf cukup panjang dan diakhiri '.'
- tanpa sisa format daftar ('- ', 'N) ...') dan tanpa label berkolon di awal paragraf
- tanpa bahasa 'klaim' (asesor lebih suka pernyataan tegas)
- slot [ISI cukup banyak untuk diisi tim
- referensi butir yang disebut harus benar-benar ada
"""
import glob
import importlib.util
import json
import re
import sys

PATH = 'src/data/accreditation.json'

LABELS = ('Kebijakan dan mekanisme', 'Pelaksanaan tiga tahun', 'Capaian terhadap',
          'Evaluasi, tindak lanjut', 'Integrasi', 'Kendala dan perbaikan',
          'Kesimpulan', 'Simpulan evaluasi', 'Pemosisian', 'Keterkaitan antarbutir')


def load_templates():
    tpl = {}
    for f in sorted(glob.glob('scripts/kerangka_v2/k*.py')):
        spec = importlib.util.spec_from_file_location('t_' + f.replace('/', '_'), f)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        for k, v in mod.T.items():
            if k in tpl:
                raise SystemExit(f'DUPLIKAT kode {k} di {f}')
            tpl[k] = v
    return tpl


def validate(kode, paras, ins):
    if len(paras) != 4:
        raise SystemExit(f'{kode}: paragraf = {len(paras)} (harus 4)')
    for pi, p in enumerate(paras):
        if len(p) < 250:
            raise SystemExit(f'{kode} p{pi + 1}: terlalu pendek ({len(p)})')
        if not p.rstrip().endswith('.'):
            raise SystemExit(f'{kode} p{pi + 1}: tidak diakhiri titik')
        if re.match(r'^\d\)', p) or p.startswith('- '):
            raise SystemExit(f'{kode} p{pi + 1}: sisa format daftar')
        for lab in LABELS:
            if p.startswith(lab + ':'):
                raise SystemExit(f'{kode} p{pi + 1}: label berkolon "{lab}"')
        if re.search(r'berklaim|mengklaim|diklaim|klaim skor', p, re.IGNORECASE):
            raise SystemExit(f'{kode} p{pi + 1}: bahasa klaim')
    joined = '\n'.join(paras)
    n_isi = len(re.findall(r'\[ISI', joined))
    if n_isi < 3:
        raise SystemExit(f'{kode}: hanya {n_isi} slot [ISI')
    # kalimat mengalir: rata-rata kalimat tak terlalu panjang (maks ~40 kata)
    for pi, p in enumerate(paras):
        for s in re.split(r'(?<=[.]) ', p):
            if len(s.split()) > 60:
                raise SystemExit(f'{kode} p{pi + 1}: kalimat >60 kata -> {s[:80]}...')
    # referensi antarbutir yang disebut harus valid
    for ref in set(re.findall(r'butir (\d+[A-C]?)', joined)):
        if ref not in ins:
            raise SystemExit(f'{kode}: menyebut butir tidak dikenal "{ref}"')
    return n_isi


def main():
    tpl = load_templates()
    d = json.load(open(PATH, encoding='utf-8'))
    ins = {i['kode'] for i in d['INS']}
    missing = ins - set(tpl)
    extra = set(tpl) - ins
    if missing or extra:
        raise SystemExit(f'COVERAGE tidak pas; kurang={sorted(missing)} lebih={sorted(extra)}')
    lens, isis = [], []
    for i in d['INS']:
        paras = tpl[i['kode']]
        n_isi = validate(i['kode'], paras, ins)
        i['kerangka'] = '\n'.join(paras)
        lens.append(len(i['kerangka']))
        isis.append(n_isi)
    json.dump(d, open(PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'OK 65/65 butir; panjang min {min(lens)} median {sorted(lens)[32]} maks {max(lens)}; '
          f'slot [ISI min {min(isis)} median {sorted(isis)[32]} maks {max(isis)}')


if __name__ == '__main__':
    sys.path.insert(0, '.')
    main()
