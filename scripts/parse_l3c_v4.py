#!/usr/bin/env python3
"""Parse Lampiran 3c PerBAN-PT 19/2026 (PTS Akademik) — v4 final berbasis sel tabel.

PDF punya rulings sehingga pdfplumber.find_tables() memberi sel per butir.
Sub-butir (6A dst.) = seksi dalam sel aspek/deskripsi yang barisnya diawali
"A."–"D.". Mapping kode aplikasi: NA = intro + seksi A; NB/NC/ND = seksi tsb;
butir tanpa seksi = plain.

Pemakaian:
  python3 -I scripts/parse_l3c_v4.py <pdf> <out.json>
"""
import json
import re
import sys

import pdfplumber

SEC_RE = re.compile(r'^[A-D]\.\s')
NOMOR_RE = re.compile(r'^\d{1,2}$')


def parse_book(path: str) -> dict:
    rows = {}
    order = []
    pdf = pdfplumber.open(path)
    for pi, page in enumerate(pdf.pages):
        for t in page.find_tables():
            for row in t.extract():
                nomor = (row[4] or '').strip().replace('\n', '/')
                if not nomor or not NOMOR_RE.match(nomor):
                    # baris lanjutan (sel terpotong halaman) → gabung ke butir terakhir
                    if order and row and any(row):
                        cur = rows[order[-1]]
                        for ci in (0, 1, 2, 3, 5, 6, 7):
                            if ci < len(row) and row[ci]:
                                cur[ci] = (cur[ci] + '\n' + row[ci]).strip()
                    continue
                n = int(nomor)
                rows[n] = [(row[ci] or '') for ci in range(min(8, len(row)))]
                while len(rows[n]) < 8:
                    rows[n].append('')
                order.append(n)
    pdf.close()
    return rows


def split_secs(text: str):
    """Sel → (intro, {A: teks, B: ...}). Baris berawalan 'A.'-'D.' memulai seksi."""
    intro, secs, cur = [], {}, None
    for line in (text or '').splitlines():
        s = line.strip()
        m = re.match(r'^([A-D])\.\s*(.*)$', s)
        if m:
            cur = m.group(1)
            secs[cur] = [m.group(2)]
        elif cur:
            secs[cur].append(s)
        else:
            intro.append(s)
    norm = lambda parts: re.sub(r'\s+', ' ', ' '.join(parts)).strip()
    return norm(intro), {k: norm(v) for k, v in secs.items()}


def main():
    pdf_path, out_path = sys.argv[1], sys.argv[2]
    print('parsing', pdf_path)
    rows = parse_book(pdf_path)
    print('butir terbaca:', sorted(rows.keys()))
    out = {}
    for n in sorted(rows):
        kriteria, sasaran, justifikasi, indikator, nomor, aspek, sumber, deskripsi = rows[n]
        a_intro, a_secs = split_secs(aspek)
        d_intro, d_secs = split_secs(deskripsi)
        out[str(n)] = {
            'kriteria': re.sub(r'\s+', ' ', kriteria).strip(),
            'sasaran': re.sub(r'\s+', ' ', sasaran).strip(),
            'indikator': re.sub(r'\s+', ' ', indikator).strip(),
            'sumber': re.sub(r'\s+', ' ', sumber).strip(),
            'aspek_full': re.sub(r'\s+', ' ', aspek).strip(),
            'deskripsi_full': re.sub(r'\s+', ' ', deskripsi).strip(),
            'aspek_intro': a_intro,
            'aspek_secs': a_secs,
            'deskripsi_intro': d_intro,
            'deskripsi_secs': d_secs,
        }
        print(f"  {n}: kriteria={out[str(n)]['kriteria'][:16]!r} sasaran={out[str(n)]['sasaran'][:10]!r} "
              f"aspek_secs={sorted(a_secs)} desc_secs={sorted(d_secs)} desc_intro={'ya' if d_intro else 'tidak'}")
    json.dump(out, open(out_path, 'w'), ensure_ascii=False, indent=1)
    print('OK ->', out_path)


if __name__ == '__main__':
    main()
