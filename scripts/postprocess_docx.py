#!/usr/bin/env python3
"""Pasca-proses docx multi-section (kompatibilitas WPS):
1. Hapus <w:pgNumType/> kosong pada section cover.
2. Patch instrText footer: PAGE -> PAGE \\* ROMAN (footer 1) / PAGE \\* arabic (footer lainnya).
Footer section TOC vs body adalah file footerN.xml berbeda; pemetaan via urutan section di document.xml.
"""
import re, shutil, sys, zipfile

path = sys.argv[1]
tmp = path + '.tmp'
shutil.copy(path, tmp)

with zipfile.ZipFile(tmp, 'r') as z:
    names = z.namelist()
    files = {n: z.read(n) for n in names}

doc = files['word/document.xml'].decode('utf-8')
doc = doc.replace('<w:pgNumType/>', '')

# Bersihkan paragraf field-start TOC: setelah fldChar separate tidak boleh ada
# teks entri (sisa injeksi) — kalau tidak, entri pertama tampil dobel di daftar isi.
def bersihkan_field_start(m):
    p = m.group(0)
    if 'TOC \\h' not in p and 'TOC \\o' not in p:
        return p
    sep = p.find('w:fldCharType="separate"')
    if sep == -1:
        return p
    end_r = p.find('</w:r>', sep)
    if end_r == -1:
        return p
    return p[:end_r + 6] + '</w:p>'

doc = re.sub(r'<w:p\b[^>]*>.*?</w:p>', bersihkan_field_start, doc, count=0, flags=re.S)


# urutan sectPr dalam dokumen: index 0 = cover, 1 = TOC (roman), 2 = body (arabic)
sect_fmt = []
for m in re.finditer(r'<w:sectPr[^>]*>.*?</w:sectPr>', doc, re.S):
    s = m.group(0)
    fmt = 'roman' if 'upperRoman' in s else ('arabic' if 'w:fmt="decimal"' in s else None)
    foot = re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', s)
    sect_fmt.append((fmt, foot))

# r:id footer -> nama file footer (via rels)
rels = files['word/_rels/document.xml.rels'].decode('utf-8')
rid_to_file = dict(re.findall(r'Id="([^"]+)"[^>]*Target="(footer\d+\.xml)"', rels))

for fmt, foots in sect_fmt:
    if not fmt:
        continue
    for rid in foots:
        fn = rid_to_file.get(rid)
        if not fn:
            continue
        key = 'word/' + fn
        if key not in files:
            continue
        fx = files[key].decode('utf-8')
        switch = 'ROMAN' if fmt == 'roman' else 'arabic'
        fx = re.sub(r'(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)',
                    rf'\1 PAGE \\* {switch} \\* MERGEFORMAT \2', fx)
        files[key] = fx.encode('utf-8')

files['word/document.xml'] = doc.encode('utf-8')
with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
    for n, data in files.items():
        z.writestr(n, data)
print('pasca-proses footer OK:', path)
