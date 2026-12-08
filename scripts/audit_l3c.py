#!/usr/bin/env python3
"""Audit 65 butir aplikasi vs Lampiran 3c Unggul (hasil parse_l3c_v5).

Perbandingan per kode butir aplikasi:
  aspek      : app INS.aspek vs (intro+A | seksi L | teks penuh utk plain)
  ambang_u   : app INS.ambang_u vs seksi deskripsi / teks penuh (marker 'Syarat perlu' dibuang)
  sumber_data: app INS.sumber_data vs kolom sumber
Skor pakai difflib ratio; ambang < 0.85 dan aspek < 0.85 ditandai.

Pemakaian: python3 -I scripts/audit_l3c.py <book.json> <laporan.txt>
"""
import difflib
import json
import re
import sys

APP = 'src/data/accreditation.json'
SYARAT_RE = re.compile(r'\s*Syarat\s+perlu\s+status\s+terakreditasi\s+Unggul\s*$', re.IGNORECASE)
LEAD_SEC_RE = re.compile(r'^\s*([A-D])\.\s*')


def norm(s: str) -> str:
    s = re.sub(r'\s+', ' ', s or '').strip()
    return s


def strip_leading_sec(s: str) -> str:
    return norm(LEAD_SEC_RE.sub('', s))


def ratio(a: str, b: str) -> float:
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()


def main():
    book = json.load(open(sys.argv[1]))
    out_path = sys.argv[2]
    d = json.load(open(APP))
    ins = {i['kode']: i for i in d['INS']}
    report = []
    stats = {'aspek': [], 'ambang': [], 'sumber': []}
    for kode, it in ins.items():
        m = re.fullmatch(r'(\d{1,2})([A-D]?)', kode)
        no, L = m.group(1), m.group(2)
        b = book.get(no)
        if not b:
            report.append((kode, 'MISSING-BOOK', '', 0.0, 'baris buku tidak terbaca'))
            continue
        secs = b['aspek_secs']
        descs = b['deskripsi_secs']
        # --- aspek ---
        if L:
            if L == 'A':
                ref = norm(secs.get('intro', '') + ' ' + secs.get('A', ''))
            else:
                ref = norm(secs.get(L, ''))
            if not ref:
                ref = norm(b["aspek"])
        else:
            ref = norm(b["aspek"])
        app_aspek = strip_leading_sec(it['aspek'])
        ref = strip_leading_sec(ref)
        ra = ratio(app_aspek, ref)
        stats['aspek'].append(ra)
        if ra < 0.85:
            report.append((kode, 'ASPEK', app_aspek[:150], ra, 'REF: ' + ref[:150]))
        # --- ambang ---
        app_amb = norm(SYARAT_RE.sub('', it['ambang_u']))
        app_amb = strip_leading_sec(app_amb)
        if L:
            ref_d = descs.get(L, '')
            ref_d = strip_leading_sec(ref_d)
            if not ref_d or ratio(app_amb, ref_d) < 0.80:
                # fallback: cari posisi awal app ambang dalam deskripsi penuh
                full = strip_leading_sec(b["deskripsi"])
                head = norm(app_amb)[:80]
                idx = full.find(head[:40])
                if idx >= 0:
                    ref_d = full[idx:]
                else:
                    ref_d = full if not ref_d else (ref_d + ' || FULL: ' + full[:120])
        else:
            ref_d = strip_leading_sec(b["deskripsi"])
        rd = ratio(app_amb, ref_d)
        stats['ambang'].append(rd)
        if rd < 0.85:
            report.append((kode, 'AMBANG', app_amb[:150], rd, 'REF: ' + ref_d[:150]))
        # --- sumber ---
        rs = ratio(it['sumber_data'], b['sumber'])
        stats['sumber'].append(rs)
        if rs < 0.75:
            report.append((kode, 'SUMBER', it['sumber_data'][:100], rs, 'REF: ' + b['sumber'][:100]))
    # ringkasan
    lines = []
    lines.append(f'=== AUDIT 65 BUTIR vs {sys.argv[1]}')
    for k, v in stats.items():
        lines.append(f'{k}: n={len(v)} rata={sum(v)/max(len(v),1):.3f} min={min(v):.3f}')
    lines.append('')
    lines.append(f'--- temuan ({len(report)}):')
    for kode, jenis, app, r, ref in report:
        lines.append(f'[{kode}] {jenis} (r={r:.2f})')
        lines.append(f'  APP: {app}')
        lines.append(f'  {ref}')
        lines.append('')
    open(out_path, 'w').write('\n'.join(lines))
    print('\n'.join(lines[:14]))
    print(f'... laporan lengkap: {out_path} ({len(report)} temuan)')


if __name__ == '__main__':
    main()
