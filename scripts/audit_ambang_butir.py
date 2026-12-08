#!/usr/bin/env python3
"""Audit ambang LEVEL BUTIR: gabungan ambang sub-butir app vs blok deskripsi buku.

Gabungan (per nomor, urutan A,B,C) teks ambang app dinormalisasi (marker 'A.'-'D.'
dihapus, 'Syarat perlu...' dibuang) lalu dibandingkan dengan deskripsi buku
(juga ternormalisasi). Ratio rendah = isi beda → perlu patch.
"""
import difflib
import json
import re
import sys

SYARAT_RE = re.compile(r'\s*Syarat\s*perlu\s*status\s*terakreditasi\s*Unggul\s*$', re.IGNORECASE)
SYARAT_MID_RE = re.compile(r'Syarat\s*Perlu\s*status\s*terakreditasi\s*unggul\.?\s*', re.IGNORECASE)
SEC_MARK_RE = re.compile(r'(?:^|(?<=\s))([A-D])\.\s*')


def norm_base(s: str) -> str:
    s = re.sub(r'\s+', ' ', s or '').strip()
    s = SYARAT_MID_RE.sub(' ', s)
    s = SYARAT_RE.sub('', s)
    s = SEC_MARK_RE.sub(' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def main():
    book = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    d = json.load(open('src/data/accreditation.json'))
    ins = {i['kode']: i for i in d['INS']}
    # kelompokkan kode app per nomor
    by_no = {}
    for kode in ins:
        m = re.fullmatch(r'(\d{1,2})([A-D]?)', kode)
        by_no.setdefault(m.group(1), []).append((m.group(2) or 'A', kode))
    lines = []
    findings = []
    for no in sorted(by_no, key=int):
        subs = sorted(by_no[no])
        app_join = norm_base(' '.join(ins[k]['ambang_u'] for _L, k in subs))
        b = book.get(no)
        if not b:
            findings.append((no, 'BOOK MISSING'))
            continue
        ref = norm_base(b['deskripsi'])
        r = difflib.SequenceMatcher(None, app_join, ref).ratio()
        if r < 0.90:
            findings.append((no, f'r={r:.2f}', app_join, ref))
        lines.append(f'{no}: r={r:.3f}')
    print('\n'.join(lines))
    rep = ['=== TEMUAN AMBANG LEVEL BUTIR (r < 0.90)']
    for f in findings:
        rep.append(f'--- butir {f[0]} {f[1]}')
        if len(f) > 2:
            rep.append('APP : ' + f[2])
            rep.append('BOOK: ' + f[3])
        rep.append('')
    open(out, 'w').write('\n'.join(rep))
    print(f'\ntemuan: {len(findings)} -> {out}')


if __name__ == '__main__':
    main()
