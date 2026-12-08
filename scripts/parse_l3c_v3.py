#!/usr/bin/env python3
"""Parse Lampiran 3c PerBAN-PT 19/2026 (PTS Akademik) — v3, pemisahan sub-butir A/B/C.

Struktur buku: 39 baris indikator (Nomor Indikator = angka, x ≈ 292-300), kolom
Aspek/Deskripsi berisi sub-seksi bertanda "A." / "B." / "C." pada awal baris →
itulah sub-butir (6A, 6B, ...). Keluaran: per kode butir aplikasi (65) berisi
aspek, deskripsi (ambang), sumber data, indikator, kriteria, sasaran.

Pemakaian:
  python3 -I scripts/parse_l3c_v3.py <pdf> <codes.json> <out.json>
codes.json: daftar kode aplikasi (urutan resmi, 65 butir).
"""
import json
import re
import sys

import pdfplumber

ORDER = ['kriteria', 'sasaran', 'justifikasi', 'indikator', 'nomor', 'aspek', 'sumber', 'deskripsi']
# pita x tempat token nomor baris muncul (UNGGUL ~296-298, TERA ~292-293)
NOMOR_BAND = (283, 312)
SEC_RE = re.compile(r'^[A-D]\.$')


def normalize(s: str) -> str:
    return re.sub(r'\s+', ' ', s).strip()


def detect_columns(page):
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
    # fallback umum bila anchor header hilang (posisi konsisten antar halaman buku ini)
    fb = {'kriteria': 26, 'sasaran': 58, 'justifikasi': 120, 'indikator': 218, 'nomor': 293, 'aspek': 403, 'sumber': 626, 'deskripsi': 710}
    for n in ORDER:
        if x[n] is None:
            x[n] = {'x0': fb[n]}
    starts = [x[n]['x0'] for n in ORDER]
    for i in range(1, len(starts)):
        if starts[i] <= starts[i - 1]:
            starts[i] = starts[i - 1] + 1
    return top + 50, starts


def col_of(x0: float, starts: list) -> str:
    for i in range(len(ORDER)):
        if starts[i] <= x0 < (starts[i + 1] if i + 1 < len(starts) else 900):
            return ORDER[i]
    return 'deskripsi'


def parse_book(path: str, app_codes: list[str]):
    """Return (rows, sections): rows[nomor] = dict kolom dgn struktur baris;
    sections berisi pemetaan kode aplikasi -> teks aspek/deskripsi per sub-seksi."""
    rows = {}
    cur = None
    cur_no = None
    pdf = pdfplumber.open(path)
    for page in pdf.pages:
        det = detect_columns(page)
        if det is None:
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
                cols[col_of(w['x0'], starts)].append(w)
            # token nomor baris: angka pendek pada pita NOMOR_BAND, kolom nomor
            nomor_tok = next((w for w in cols['nomor'] if NOMOR_BAND[0] <= w['x0'] <= NOMOR_BAND[1] and re.fullmatch(r'\d{1,2}', w['text'])), None)
            if nomor_tok is None:
                nomor_tok = next((w for w in lws if NOMOR_BAND[0] <= w['x0'] <= NOMOR_BAND[1] and re.fullmatch(r'\d{1,2}', w['text'])), None)
            if nomor_tok is not None:
                n = int(nomor_tok['text'])
                if cur_no is not None:
                    rows[cur_no] = cur
                cur_no = n
                cur = {c: [] for c in ORDER}
            if cur is not None:
                for c in ORDER:
                    cur[c].append((ltop, [w['text'] for w in cols[c]]))
    if cur_no is not None:
        rows[cur_no] = cur
    pdf.close()
    return rows


def split_sections(linelist):
    """Pecah kolom (list of (top, [words])) jadi seksi A-D + intro.
    Return dict: {'intro': [...], 'A': [...], 'B': ...} berupa teks."""
    secs = {}
    cur_key = 'intro'
    out_lines = {cur_key: []}
    for _top, words in linelist:
        if words and SEC_RE.match(words[0]):
            cur_key = words[0][0]
            out_lines[cur_key] = []
            words = words[1:]  # buang penanda, sisakan isi
        out_lines[cur_key].append(' '.join(words))
    return {k: normalize('\n'.join(v)) for k, v in out_lines.items() if normalize('\n'.join(v))}


def main():
    pdf_path, codes_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
    app_codes = json.load(open(codes_path))
    print(f'parsing {pdf_path} ...')
    rows = parse_book(pdf_path, app_codes)
    print(f'baris indikator terbaca: {sorted(rows.keys())}')
    result = {}
    for no, c in rows.items():
        aspek_secs = split_sections(c['aspek'])
        desc_secs = split_sections(c['deskripsi'])
        result[str(no)] = {
            'kriteria': normalize(' '.join(w for _t, ws in c['kriteria'] for w in ws)),
            'sasaran': normalize(' '.join(w for _t, ws in c['sasaran'] for w in ws)),
            'indikator': normalize(' '.join(w for _t, ws in c['indikator'] for w in ws)),
            'sumber': normalize(' '.join(w for _t, ws in c['sumber'] for w in ws)),
            'aspek_secs': aspek_secs,
            'desc_secs': desc_secs,
        }
    json.dump(result, open(out_path, 'w'), ensure_ascii=False, indent=1)
    # ringkasan seksi
    for no in sorted(result, key=int):
        r = result[no]
        print(f"  butir {no}: aspek[{', '.join(r['aspek_secs'])}] desc[{', '.join(r['desc_secs'])}]")
    print(f'OK -> {out_path}')


if __name__ == '__main__':
    main()
