#!/usr/bin/env python3
"""Pascaproses docx laporan: hapus pgNumType kosong + pasang switch format PAGE di footer.
Footer bertanda warna 807F80 -> PAGE \\* ROMAN (seksi Daftar Isi); footer lain -> \\* arabic (isi).
"""
import re, shutil, sys, zipfile, os

PATH = sys.argv[1] if len(sys.argv) > 1 else '/home/z/my-project/download/Laporan_Perbaikan_Aplikasi_Akreditasi_UNITA.docx'
TMP = PATH + '.tmp'

with zipfile.ZipFile(PATH) as z:
    names = z.namelist()
    contents = {n: z.read(n) for n in names}

# 1) document.xml: buang <w:pgNumType/> kosong (docx-js mengeluarkannya di seksi cover)
doc = contents['word/document.xml'].decode('utf-8')
doc, n_pg = re.subn(r'<w:pgNumType/>', '', doc)

# 2) document.xml: buang entri contoh bawaan docx-js pada paragraf field TOC
#    (hyperlink _Toc1 dengan PAGEREF kosong -> tampil sebagai entri duplikat tanpa nomor halaman)
doc, n_sample = re.subn(r'<w:hyperlink w:history="1" w:anchor="_Toc1">.*?</w:hyperlink>', '', doc, flags=re.S)
contents['word/document.xml'] = doc.encode('utf-8')

# 2) footer*.xml: sisipkan switch format pada field PAGE
n_roman = n_arabic = 0
for name in list(contents):
    if not re.match(r'word/footer\d+\.xml$', name):
        continue
    xml = contents[name].decode('utf-8')
    fmt = 'ROMAN' if '807F80' in xml else 'arabic'
    def repl(m):
        global n_roman, n_arabic
        if fmt == 'ROMAN':
            n_roman += 1
        else:
            n_arabic += 1
        return m.group(1) + f' PAGE \\* {fmt} \\* MERGEFORMAT ' + m.group(2)
    xml2 = re.sub(r'(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)', repl, xml)
    contents[name] = xml2.encode('utf-8')

with zipfile.ZipFile(TMP, 'w', zipfile.ZIP_DEFLATED) as z:
    for n in names:
        z.writestr(n, contents[n])
shutil.move(TMP, PATH)
print(f'OK: pgNumType kosong dihapus={n_pg}, entri contoh TOC dihapus={n_sample}, footer ROMAN={n_roman}, footer arabic={n_arabic}')
