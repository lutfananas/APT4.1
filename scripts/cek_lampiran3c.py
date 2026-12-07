#!/usr/bin/env python3
"""Cek durasi 'X tahun' pada tiap butir accreditation.json vs Lampiran 3c
PerBAN-PT 19/2026 (IAPT 4.1 PTS Akademik Unggul).

Teks PDF ekstrak -layout berselang-seling antar kolom, sehingga kalimat panjang
tidak bisa dicocokkan utuh. Strategi: squash (buang semua spasi) lalu probe
fragmen pendek (±25 karakter) di sekitar setiap frasa durasi. Bila fragmen tak
ketemu, coba varian durasi ditukar (5<->3, lima<->tiga) untuk mendeteksi
mismatch khusus durasi.
"""
import json, re, unicodedata

LAMP = '/tmp/l3c.txt'
JSON_PATH = '/home/z/my-project/src/data/accreditation.json'


def squash(s: str) -> str:
    s = unicodedata.normalize('NFKC', s).lower()
    s = s.replace('\u2265', '>=')  # >= dinormalisasi
    return re.sub(r'[\s\u00a0]+', '', s)


def swap_dur(squashed: str) -> str:
    t = squashed
    for a, b in (('5tahun', '3tahun'), ('3tahun', '5tahun'),
                 ('limatahun', 'tigatahun'), ('tigatahun', 'limatahun')):
        t = t.replace(a, b)
    return t


def probe(text_sq: str, lamp_sq: str):
    """Kembalikan (status, varian_yang_ketemu): ok / durasi_salah / tidak_ketemu."""
    for n in (60, 40, 24):
        if text_sq in lamp_sq:
            return ('ok', n)
        if swap_dur(text_sq) in lamp_sq:
            return ('durasi_salah', n)
    return ('tidak_ketemu', None)


def main():
    lamp_sq = squash(open(LAMP, encoding='utf-8').read())
    data = json.load(open(JSON_PATH, encoding='utf-8'))

    if isinstance(data, list):
        items = data
    else:
        items = None
        for v in data.values():
            if isinstance(v, list) and v and isinstance(v[0], dict) and 'aspek' in v[0]:
                items = v
                break
    print(f'Jumlah butir: {len(items)}')

    dur_re = re.compile(r'(>=\s*)?(\d+|tiga|dua|empat|lima)\s*(\(\S+\))?\s*tahun[tahkn]*',
                        re.IGNORECASE)
    fields = ('aspek', 'tanya', 'kunci', 'bukti_saran', 'kerangka', 'sumber_data',
              'ambang_u', 'tabel_lkpt')

    temuan = 0
    for it in items:
        no = it.get('butir') or it.get('nomor') or it.get('kode') or '?'
        for f in fields:
            if f not in it:
                continue
            val = it[f]
            if isinstance(val, list):
                vals = [(f'{f}[{i}]', str(v)) for i, v in enumerate(val)]
            elif isinstance(val, dict):
                vals = [(f'{f}.{k}', str(v)) for k, v in val.items()]
            else:
                vals = [(f, str(val))]
            for fname, txt in vals:
                for m in dur_re.finditer(txt):
                    a, b = max(0, m.start() - 25), min(len(txt), m.end() + 25)
                    snippet = txt[a:b].replace('\n', ' ')
                    st, n = probe(squash(snippet), lamp_sq)
                    if st != 'ok':
                        temuan += 1
                        print(f"[{st}] butir {no} ({fname}) n={n}: …{snippet}…")

    print(f'\nTotal temuan perlu tinjau: {temuan}')


if __name__ == '__main__':
    main()
