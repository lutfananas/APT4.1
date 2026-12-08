#!/usr/bin/env python3
"""Diff penuh APP ambang vs buku untuk daftar kode (diagnosis manual audit)."""
import difflib
import json
import re
import sys

SYARAT_RE = re.compile(r'\s*Syarat\s+perlu\s+status\s+terakreditasi\s+Unggul\s*$', re.IGNORECASE)


def norm(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def main():
    book = json.load(open(sys.argv[1]))
    codes = sys.argv[2].split(',')
    d = json.load(open('src/data/accreditation.json'))
    ins = {i['kode']: i for i in d['INS']}
    for kode in codes:
        m = re.fullmatch(r'(\d{1,2})([A-D]?)', kode)
        no, L = m.group(1), m.group(2)
        b = book[no]
        descs = b['deskripsi_secs']
        app = norm(SYARAT_RE.sub('', ins[kode]['ambang_u']))
        if L:
            ref = norm(descs.get(L, ''))
            if not ref:
                ref = norm(b['deskripsi'])
        else:
            ref = norm(b['deskripsi'])
        print('=' * 26, kode)
        print('APP :', app)
        print('BOOK:', ref)
        print('RATIO:', round(difflib.SequenceMatcher(None, app, ref).ratio(), 3))
        print()


if __name__ == '__main__':
    main()
