#!/usr/bin/env python3
"""Cek cepat isi matriks K1 (xlsx + docx) yang baru dibuat ulang."""
import re

# --- XLSX ---
from openpyxl import load_workbook
wb = load_workbook('/home/z/my-project/download/Matriks_Pelampauan_SN_Dikti_Kriteria1_UNITA.xlsx', read_only=True)
print('SHEET:', wb.sheetnames)
for ws in wb.worksheets:
    print(f'  {ws.title}: {ws.max_row} baris x {ws.max_column} kolom')
ws0 = wb.worksheets[0]
rows = list(ws0.iter_rows(min_row=1, max_row=min(6, ws0.max_row), values_only=True))
for r in rows:
    print('  |', ' ; '.join(str(c)[:40] for c in r if c is not None)[:160])

# --- DOCX ---
from docx import Document
d = Document('/home/z/my-project/download/Matriks_Pelampauan_SN_Dikti_Kriteria1_UNITA.docx')
heads = [p.text for p in d.paragraphs if p.style.name.startswith('Heading') and p.text.strip()]
print('\nDOCX heading:', len(heads), '| tabel:', len(d.tables), '| gambar:', len(d.inline_shapes))
for h in heads[:12]:
    print('  #', h[:70])
teks = '\n'.join(p.text for p in d.paragraphs) + '\n' + '\n'.join(c.text for t in d.tables for row in t.rows for c in row.cells)
sisa = re.findall(r'(XXX|TODO|待补充|【[^】]*】|____)', teks)
print('Placeholder tersisa:', sisa if sisa else 'TIDAK ADA')
print('Sebutan AMI:', teks.count('AMI'), '| Butir 39 bukti gabungan di K1?', 'ya' if 'pemda/industri' in teks else 'tidak (wajar, K1 bukan kriteria terakhir)')
