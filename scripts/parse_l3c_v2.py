#!/usr/bin/env python3
"""Parse Lampiran 3c PerBAN-PT 19/2026 (PTS Akademik) per kolom jadi JSON per butir. v2

Kolom "Nomor Indikator" header kadang dua baris (Nomor/Indikator) sehingga anchor
'nomor' bisa hilang — ditangani dengan interpolasi batas antara kolom indikator & aspek.
Baris dipisah dengan token kolom nomor yang cocok dengan urutan kode butir diharapkan.

Pemakaian:
  python3 -I scripts/parse_l3c_v2.py <pdf> <codes.json> <out.json> [--debug]
"""
import json
import re
import sys

import pdfplumber

ORDER = ['kriteria', 'sasaran', 'justifikasi', 'indikator', 'nomor', 'aspek', 'sumber', 'deskripsi']


def normalize(s: str) -> str:
    return re.sub(r'\s+', ' ', s).strip()


def detect_columns(page, debug=False):
    """Deteksi 8 batas kiri kolom dari header tabel. Return (body_top, starts) atau None."""
    words = page.extract_words()
    kw = [w for w in words if w['text'].strip().lower() == 'kriteria']
    if not kw:
        return None
    top = kw[0]['top']
    band = [w for w in words if top - 3 <= w['top'] <= top + 52]
    occ = {n: [] for n in ORDER}
    for w in band:
        t = w['text'].strip().lower()
        if t in occ:
            occ[t].append(w)
    x = {}
    x['kriteria'] = min(occ['kriteria'], key=lambda w: w['x0']) if occ['kriteria'] else None
    for n in ('sasaran', 'justifikasi', 'nomor', 'aspek', 'sumber', 'deskripsi'):
        x[n] = occ[n][0] if occ[n] else None
    if occ['indikator']:
        base = x['justifikasi']['x0'] if x['justifikasi'] else 150
        cand = [w for w in occ['indikator'] if w['x0'] > base]
        x['indikator'] = min(cand, key=lambda w: w['x0']) if cand else None
    else:
        x['indikator'] = None
    # interpolasi anchor hilang
    if x['nomor'] is None and x['indikator'] and x['aspek']:
        x['nomor'] = {'x0': (x['indikator']['x1'] + x['aspek']['x0']) / 2, '_syn': True}
    if x['sasaran'] is None and x['kriteria'] and x['justifikasi']:
        x['sasaran'] = {'x0': (x['kriteria']['x1'] + x['justifikasi']['x0']) / 2, '_syn': True}
    if x['indikator'] is None and x['justifikasi'] and x['nomor']:
        x['indikator'] = {'x0': (x['justifikasi']['x1'] + x['nomor']['x0']) / 2, '_syn': True}
    if x['sumber'] is None and x['aspek'] and x['deskripsi']:
        x['sumber'] = {'x0': (x['aspek']['x1'] if x['aspek'].get('x1') else 620) * 0 + (x['deskripsi']['x0'] - 60), '_syn': True}
    if debug:
        print('   anchors:', {n: (round(v['x0']) if v else None) for n, v in x.items()})
    starts = []
    for n in ORDER:
        if x[n] is None:
            return None
        starts.append(x[n]['x0'])
    # pastikan monotonic
    for i in range(1, len(starts)):
        if starts[i] <= starts[i - 1]:
            starts[i] = starts[i - 1] + 1
    body_top = top + 50
    return body_top, starts


def parse_book(path: str, expected: list[str], debug=False) -> dict:
    out = {}
    cur = None
    cur_code = None
    pdf = pdfplumber.open(path)
    for pi, page in enumerate(pdf.pages):
        det = detect_columns(page, debug)
        if det is None:
            print(f'  hal {pi}: header tidak terdeteksi — lewati')
            continue
        body_top, starts = det
        words = [w for w in page.extract_words() if w['top'] > body_top]
        words.sort(key=lambda w: (w['top'], w['x0']))
        lines = []
        for w in words:
            if lines and w['top'] - lines[-1][0] <= 3.0:
                lines[-1][1].append(w)
            else:
                lines.append([w['top'], [w]])
        for ltop, lws in lines:
            cols = {n: [] for n in ORDER}
            for w in lws:
                for i in range(len(ORDER)):
                    if starts[i] <= w['x0'] < (starts[i + 1] if i + 1 < len(starts) else page.width + 1):
                        cols[ORDER[i]].append(w)
                        break
            nomor_txt = normalize(' '.join(w['text'] for w in cols['nomor']))
            if nomor_txt in expected:
                if cur_code is not None:
                    out[cur_code] = cur
                cur_code = nomor_txt
                cur = {n: [] for n in ORDER}
                for n in ORDER:
                    cur[n].extend(w['text'] for w in cols[n])
            elif cur is not None:
                for n in ORDER:
                    cur[n].extend(w['text'] for w in cols[n])
    if cur_code is not None:
        out[cur_code] = cur
    pdf.close()
    return {k: {n: normalize(' '.join(v)) for n, v in c.items()} for k, c in out.items()}


def main():
    pdf_path, codes_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
    debug = '--debug' in sys.argv
    expected = set(json.load(open(codes_path)))
    print(f'parsing {pdf_path} (harap {len(expected)} butir)...')
    res = parse_book(pdf_path, expected, debug)
    found = list(res.keys())
    missing = [c for c in sorted(expected) if c not in res]
    print(f'ditemukan {len(found)} baris; hilang: {missing}')
    json.dump(res, open(out_path, 'w'), ensure_ascii=False, indent=1)
    print(f'OK -> {out_path}')


if __name__ == '__main__':
    main()
