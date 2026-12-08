#!/usr/bin/env python3
"""Debug alur token nomor & seksi pada halaman tertentu (tiruan alur v5)."""
import pdfplumber
import re

NUM_RE = re.compile(r'^\d{1,2}$')
SEC_RE = re.compile(r'^([A-D])\.$')

pdf = pdfplumber.open('upload/Lampiran-3c-PerBAN-PT-19-2026-IAPT-4.1-PTS-Akademik_Unggul.pdf')
cur = 12
expected = 13
for pi in (2, 3):
    page = pdf.pages[pi]
    words = page.extract_words()
    words.sort(key=lambda w: (round(w['top']), w['x0']))
    for w in words:
        if w['x0'] < 12:
            continue
        if 286 <= w['x0'] <= 312 and NUM_RE.match(w['text']):
            print(f'hal{pi} NOMOR {w["text"]} top={round(w["top"],1)} expected_match={int(w["text"]) == expected}')
        elif w['text'] in ('A.', 'B.', 'C.', 'D.') and w['x0'] < 330:
            print(f'hal{pi} SEC {w["text"]} top={round(w["top"],1)} x0={round(w["x0"],1)}')
pdf.close()
