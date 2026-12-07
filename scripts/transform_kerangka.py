#!/usr/bin/env python3
"""Ubah kerangka jawaban 65 butir dari daftar bernomor menjadi paragraf narasi LED khas.

Pola narasi mengikuti panduan LED BAN-PT / LLDikti (siklus PPEPP):
  P1 Penetapan  : peran butir + kebijakan & mekanisme ("telah menetapkan ... dijabarkan ...")
  P2 Pelaksanaan: implementasi tiga tahun (TS-2, TS-1, TS) dengan data & tren
  P3 Pemosisian : capaian terhadap deskriptor/ambang Unggul + keterkaitan antarbutir
  P4 Evaluasi   : evaluasi PPEPP, tindak lanjut, kendala, simpulan ("Dengan demikian ...")

Semua isi mentah butir (klaim, data [ISI: ...], dokumen) dipertahankan verbatim —
hanya susunan berubah: dari butir-butir menjadi prosa mengalir. Validasi memastikan
tidak ada slot [ISI atau isi yang hilang.
"""
import json
import re

PATH = 'src/data/accreditation.json'

# ---- kalimat pengantar khas per paragraf -------------------------------------
F1 = 'Kebijakan dan mekanismenya ditetapkan serta dijalankan secara berjenjang sebagai berikut: '
F2 = 'Selama tiga tahun terakhir (TS-2, TS-1, dan TS), pelaksanaannya ditunjukkan oleh: '
F3 = 'Pemosisian terhadap deskriptor Unggul: '
F5 = 'Keterkaitan antarbutir: '
F4 = 'Dalam siklus PPEPP, '
F6 = 'Kendala dan perbaikan berkelanjutan: '
KES = 'Simpulan evaluasi diri: '

LABELS = [  # label bagian yang dihapus karena sudah diwakili kalimat pengantar
    'Kebijakan dan mekanisme',
    'Pelaksanaan tiga tahun',
    'Capaian terhadap deskriptor Unggul',
    'Evaluasi, tindak lanjut, dan hasil (siklus PPEPP)',
    'Evaluasi, tindak lanjut, hasil (siklus PPEPP)',
    'Evaluasi – tindak lanjut – hasil (siklus PPEPP)',
    'Integrasi',
    'Kendala dan perbaikan berkelanjutan',
    'Kesimpulan analisis',
]


def strip_label(s: str) -> str:
    s = s.strip()
    for lab in sorted(LABELS, key=len, reverse=True):
        pat = '^' + re.escape(lab) + r'\s*[:.\u2013\u2014-]?\s*'
        m = re.match(pat, s, flags=re.IGNORECASE)
        if m:
            return s[m.end():].strip()  # '' bila baris murni label
    return s


def is_structural(body: str) -> bool:
    """Sisa label yang pendek, tanpa [ISI, tanpa ':' → header struktural, buang."""
    return len(body) <= 60 and '[ISI' not in body and not body.endswith(':')


def norm_piece(p: str) -> str:
    """Satu potongan isi → kalimat utuh (pembuka '- ' dihapus, tanda akhir dirapikan)."""
    p = re.sub(r'^-\s+', '', p.strip())
    p = re.sub(r'\s+', ' ', p)
    if not p:
        return p
    if p.endswith(';'):
        p = p[:-1] + '.'
    elif not re.search(r'[.!?…:)\]\u201d"]$', p):
        p += '.'
    return p


def parse(ker: str):
    """Kerangka butir → (intro, {1..6: [potongan]}, kesimpulan, [potongan_mentah])."""
    lines = ker.replace('\r\n', '\n').split('\n')
    intro = lines[0].strip()
    secs, kes, raw = {}, [], []
    cur, kes_mode = None, False
    for ln in lines[1:]:
        ln = ln.strip()
        if not ln:
            continue
        raw.append(ln)
        m = re.match(r'^(\d)\)\s*(.*)$', ln)
        if m and not kes_mode:
            cur = int(m.group(1))
            secs.setdefault(cur, [])
            body = strip_label(m.group(2))
            if body and not is_structural(body):
                secs[cur].append(body)
            continue
        if re.match(r'^Kesimpulan analisis\b', ln, re.IGNORECASE):
            kes_mode = True
            body = re.sub(r'^Kesimpulan analisis\s*[:.]?\s*', '', ln, flags=re.IGNORECASE).strip()
            if body:
                kes.append(body)
            continue
        if kes_mode:
            kes.append(ln)
        elif cur is not None:
            secs[cur].append(ln)
    return intro, secs, kes, raw


KATA_KECIL = {'evaluasi', 'persepsi', 'kendala', 'bukti', 'temuan', 'monitoring', 'monev',
              'audit', 'tindak', 'pengawasan', 'kajian'}


def kecilkan_awal(s: str) -> str:
    """Setelah pengantar 'Dalam siklus PPEPP,', kata label berkapital → kecil."""
    m = re.match(r'^([A-Za-z]+)', s)
    if m and m.group(1).lower() in KATA_KECIL:
        return s[:1].lower() + s[1:]
    return s


def compose(ker: str, kode: str):
    intro, secs, kes, _ = parse(ker)
    # rujukan diri "Butir X adalah ..." → "Butir ini merupakan ..."
    intro = re.sub(r'^Butir\s+\S+\s+adalah\b', 'Butir ini merupakan', intro)
    intro = re.sub(r'^Butir\s+\S+\s+(membuka|menutup|menjadi|merupakan)\b', r'Butir ini \1', intro)
    if not re.search(r'[.!?…:)\]]$', intro):
        intro += '.'

    def join(n):
        return ' '.join(norm_piece(p) for p in secs.get(n, []) if norm_piece(p))

    p1 = intro + ' ' + F1 + join(1)
    p2 = F2 + join(2)
    p3 = F3 + join(3)
    if secs.get(5):
        p3 += ' ' + F5 + join(5)
    parts4 = []
    if secs.get(4):
        parts4.append(F4 + kecilkan_awal(join(4)))
    if secs.get(6):
        parts4.append(F6 + join(6))
    if kes:
        parts4.append(KES + ' '.join(norm_piece(p) for p in kes if norm_piece(p)))
    p4 = ' '.join(parts4)

    paras = [x.strip() for x in (p1, p2, p3, p4) if x.strip()]
    # rujukan "butir X" milik konten asli tetap; hanya header daftar yang tak boleh tersisa
    return '\n'.join(paras)


def isi_count(s: str) -> int:
    return len(re.findall(r'\[ISI', s))


def main():
    d = json.load(open(PATH, encoding='utf-8'))
    ins = d['INS']
    n_ok = 0
    lens = []
    for i in ins:
        old = i['kerangka']
        new = compose(old, i['kode'])
        # --- validasi: tak ada slot/isi hilang ---
        if isi_count(old) != isi_count(new):
            raise SystemExit(f"GAGAL {i['kode']}: slot [ISI {isi_count(old)} -> {isi_count(new)}")
        _, _, _, raw = parse(old)
        lost = []
        for r in raw:
            body = strip_label(re.sub(r'^\d\)\s*', '', r))
            body = norm_piece(body)
            if not body or is_structural(body):  # baris label/struktural murni — boleh hilang
                continue
            probe = body[:-1].rstrip('.;: ') if len(body) > 1 else body
            if probe.casefold() not in new.casefold():
                lost.append(r)
        if lost:
            raise SystemExit(f"GAGAL {i['kode']}: isi hilang -> {lost[:2]}")
        if re.search(r'\n- |\n\d+\)', new):
            raise SystemExit(f"GAGAL {i['kode']}: sisa format daftar")
        i['kerangka'] = new
        lens.append(len(new))
        n_ok += 1

    json.dump(d, open(PATH, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"OK {n_ok}/65 butir diubah; panjang baru: min {min(lens)} median {sorted(lens)[len(lens)//2]} maks {max(lens)}")
    for kode in ('1', '18A', '39'):
        k = next(x for x in ins if x['kode'] == kode)
        print('\n' + '=' * 96 + f"\nBUTIR {kode}\n" + '=' * 96)
        print(k['kerangka'])


if __name__ == '__main__':
    main()
