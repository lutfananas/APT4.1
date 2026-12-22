#!/usr/bin/env python3
"""Digest kunci dari seluruh teks AMI/MONEV UNITA: nilai rata-rata, kategori,
responden, tanggal pelaksanaan, dasar hukum (SK), dan judul standar."""
import re, glob, os

DIRS = ['/tmp/txt/old', '/tmp/txt/ami']
OUT = '/tmp/digest_ami.txt'
lines = []

for d in DIRS:
    for p in sorted(glob.glob(os.path.join(d, '*.txt'))):
        t = open(p, encoding='utf-8', errors='ignore').read()
        t = re.sub(r'[ \t]+', ' ', t)
        name = os.path.basename(p)
        lines.append('=' * 90)
        lines.append('FILE: ' + name)
        # tanggal (NOMOR MONTH YYYY)
        dates = re.findall(r'\b\d{1,2} (?:JANUARI|FEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|DESEMBER) 20\d{2}\b', t.upper())
        if dates:
            lines.append('TGL: ' + '; '.join(sorted(set(dates))[:6]))
        # kode dokumen
        kode = re.findall(r'(?:Kode Dokumen\s*:\s*)([^\n]{5,60})', t)
        if kode:
            lines.append('KODE: ' + ' | '.join(dict.fromkeys(k.strip() for k in kode[:3])))
        # nilai rata-rata & kategori
        for m in re.finditer(r'([Rr]ata[- ]rata[^\n]{0,120})', t):
            s = m.group(1).strip()
            if re.search(r'\d[,.]\d', s):
                lines.append('NILAI: ' + s[:150])
        for m in re.finditer(r'([Kk]ategori[^\n]{0,100})', t):
            s = m.group(1).strip()
            if any(k in s.upper() for k in ['SANGAT BAIK', 'BAIK', 'CUKUP', 'KURANG']):
                lines.append('KATEGORI: ' + s[:120])
        # responden
        for m in re.finditer(r'([^\n]{0,80}responden[^\n]{0,100})', t):
            s = m.group(1).strip()
            if re.search(r'\d', s):
                lines.append('RESPONDEN: ' + s[:140])
        # SK rektor / permendikbud yang diacu
        sk = re.findall(r'SK Rektor[^\n]{0,120}', t)
        for s in dict.fromkeys(sk):
            lines.append('SK: ' + s.strip()[:140])
        pm = re.findall(r'Permen(?:dikbud|dikbudristek|ristekdikti)[^\n]{0,110}', t)
        for s in list(dict.fromkeys(pm))[:3]:
            lines.append('PERMEN: ' + s.strip()[:120])
        lines.append('')

open(OUT, 'w').write('\n'.join(lines))
print('digest:', OUT, len(lines), 'baris')
