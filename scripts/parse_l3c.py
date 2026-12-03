#!/usr/bin/env python3
"""Ekstraksi tabel Lampiran 3c PerBAN-PT 19/2026 (IAPT 4.1 PTS Akademik Unggul).

Tahap eksplorasi: kumpulkan semua baris tabel dari tiap halaman ke
/tmp/l3c_rows.json, lalu cetak ringkasan struktur agar kolom dapat dipetakan
sebelum dibangun menjadi data per butir.
"""
import json

import pdfplumber

PDF = ('/home/z/my-project/upload/iapt41_resmi/'
       'Lampiran-3c-PerBAN-PT-19-2026-IAPT-4.1-PTS-Akademik_Unggul.pdf')
OUT = '/tmp/l3c_rows.json'


def main():
    all_rows = []
    with pdfplumber.open(PDF) as pdf:
        print(f'Jumlah halaman: {len(pdf.pages)}')
        for i, page in enumerate(pdf.pages):
            tables = page.extract_tables()
            for t in tables:
                for row in t:
                    all_rows.append({'page': i + 1, 'cells': row})
    print(f'Total baris tabel: {len(all_rows)}')

    # ringkasan lebar kolom per halaman
    from collections import Counter
    widths = Counter(len(r['cells']) for r in all_rows)
    print('Distribusi jumlah sel per baris:', dict(widths))

    json.dump(all_rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'Disimpan: {OUT}\n')

    # sampel 12 baris pertama yang non-kosong
    shown = 0
    for r in all_rows:
        cells = [('' if c is None else str(c).replace('\n', '⏎'))[:70] for c in r['cells']]
        if not any(c.strip() for c in cells):
            continue
        print(f"p{r['page']:>2} | " + ' ┃ '.join(cells))
        shown += 1
        if shown >= 12:
            break


if __name__ == '__main__':
    main()
