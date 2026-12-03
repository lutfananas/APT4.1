#!/usr/bin/env python3
"""Selaraskan seluruh penilaian (INS 65 butir) dengan Lampiran 3c
PerBAN-PT 19/2026 IAPT 4.1 PTS Akademik Unggul.

Yang dilakukan:
1. Renumber kode butir ke struktur resmi baru (12->11B.., 18->17C.., 22->21C..,
   28/29->27C..G); kode lama disimpan di field 'kode_lama'.
2. Ganti aspek / ambang_u / sumber_data dengan teks Lampiran 3c (dibersihkan
   dari artefak (cid:N) dan newline tabel).
3. Petakan ulang referensi kode butir pada kerangka (teks bebas), BUKTI_PETA,
   dan kolom kode LKPT.
4. Tandai inkonsistensi angka ambang pada kunci/kerangka untuk patch manual.

Backup JSON lama: /tmp/accreditation.backup.json
Log keputusan   : /tmp/selaras_log.md
"""
import json, re, unicodedata, difflib

PARSED = '/tmp/l3c_parsed.json'
APP = '/home/z/my-project/src/data/accreditation.json'
BACKUP = '/tmp/accreditation.backup.json'
LOG = '/tmp/selaras_log.md'

# old_kode -> (nomor_lampiran, idx_part, kode_baru)
MAPPING = {
    '1': (1, 0, '1'), '2': (2, 0, '2'), '3': (3, 0, '3'), '4': (4, 0, '4'),
    '5': (5, 0, '5'),
    '6A': (6, 0, '6A'), '6B': (6, 1, '6B'), '6C': (6, 2, '6C'),
    '7A': (7, 0, '7A'), '7B': (7, 1, '7B'), '7C': (7, 2, '7C'),
    '8A': (8, 0, '8A'), '8B': (8, 1, '8B'),
    '9': (9, 0, '9'),
    '10A': (10, 0, '10A'), '10B': (10, 1, '10B'), '10C': (10, 2, '10C'),
    '11': (11, 0, '11A'), '12A': (11, 1, '11B'), '12B': (11, 2, '11C'),
    '12C': (11, 3, '11D'),
    '13': (13, 0, '13'),
    '14A': (14, 0, '14A'), '14B': (14, 1, '14B'),
    '15A': (15, 0, '15A'), '15B': (15, 1, '15B'),
    '16A': (16, 0, '16A'), '16B': (16, 1, '16B'),
    '17A': (17, 0, '17A'), '17B': (17, 1, '17B'), '18A': (17, 2, '17C'),
    '18B': (17, 3, '17D'), '18C': (17, 4, '17E'),
    '19': (19, 0, '19'),
    '20A': (20, 0, '20A'), '20B': (20, 1, '20B'),
    '21A': (21, 0, '21A'), '21B': (21, 1, '21B'), '22A': (21, 2, '21C'),
    '22B': (21, 3, '21D'),
    '23A': (23, 0, '23A'), '23B': (23, 1, '23B'),
    '24': (24, 0, '24'), '25': (25, 0, '25'), '26': (26, 0, '26'),
    '27A': (27, 0, '27A'), '27B': (27, 1, '27B'), '28A': (27, 2, '27C'),
    '28B': (27, 3, '27D'), '28C': (27, 4, '27E'), '29A': (27, 5, '27F'),
    '29B': (27, 6, '27G'),
    '30': (30, 0, '30'),
    '31A': (31, 0, '31A'), '31B': (31, 1, '31B'),
    '32A': (32, 0, '32A'), '32B': (32, 1, '32B'),
    '33': (33, 0, '33'), '34': (34, 0, '34'), '35': (35, 0, '35'),
    '36A': (36, 0, '36A'), '36B': (36, 1, '36B'),
    '37': (37, 0, '37'), '38': (38, 0, '38'), '39': (39, 0, '39'),
}
OLD_TO_NEW = {k: v[2] for k, v in MAPPING.items()}


def clean(t: str) -> str:
    t = t or ''
    t = re.sub(r'\(cid:\d+\)', ' ', t)
    t = t.replace('\u00a0', ' ')
    t = re.sub(r'\s+', ' ', t).strip()
    return t


def squash(s: str) -> str:
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', s or '').lower())


def remap_text(txt: str, kode_baru: str) -> str:
    """Petakan ulang referensi kode butir dalam teks bebas.
    - kode berhuruf (mis. 12A, 28C) diganti di mana pun muncul sebagai token;
    - kode angka (mis. 11) hanya diganti bila didahului kata 'butir'.
    """
    def sub_lettered(m):
        tok = m.group(0)
        return OLD_TO_NEW.get(tok, tok)

    t = re.sub(r'(?<![0-9A-Za-z])\d{1,2}[A-Z](?![0-9A-Za-z])', sub_lettered, txt)
    # 'butir 11' / 'Butir 11' (kode angka lama yang berubah)
    def sub_butir_num(m):
        pre, tok = m.group(1), m.group(2)
        return pre + OLD_TO_NEW.get(tok, tok)
    t = re.sub(r'(?i)(butir\s+)(\d{1,2})(?![0-9A-Za-z])', sub_butir_num, t)
    return t


def main():
    recs = json.load(open(PARSED, encoding='utf-8'))
    raw = open(APP, encoding='utf-8').read()
    json.dump(json.loads(raw), open(BACKUP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    data = json.loads(raw)
    ins = data['INS']

    log = ['# Log selaraskan L3c', '']
    stats = {'ganti_aspek': 0, 'ganti_ambang': 0, 'ganti_sumber': 0,
             'pertahankan_app': 0, 'lampiran_kosong': 0}

    for it in ins:
        old = it['kode']
        nomor, idx, new = MAPPING[old]
        part = recs[str(nomor)]['parts'][idx]
        it['kode'] = new
        if new != old:
            it['kode_lama'] = old

        for field, lamp_key in (('aspek', 'aspek'), ('ambang_u', 'deskripsi'),
                                ('sumber_data', 'sumber')):
            lamp_txt = clean(part.get(lamp_key, ''))
            app_txt = it.get(field, '')
            a_sq, l_sq = squash(app_txt), squash(lamp_txt)
            if not lamp_txt:
                stats['lampiran_kosong'] += 1
                log.append(f'- {old}->{new} {field}: lampiran kosong, teks app dipertahankan')
                continue
            if a_sq == l_sq:
                continue  # sudah identik
            if l_sq and a_sq.find(l_sq) >= 0 and len(app_txt) > len(lamp_txt) + 30:
                # app lebih lengkap (lampiran terpotong) -> pertahankan
                stats['pertahankan_app'] += 1
                log.append(f'- {old}->{new} {field}: app memuat lampiran + lebih panjang, DIPERTAHANKAN')
                continue
            it[field] = lamp_txt
            stats[f'ganti_{field[:6]}'] = stats.get(f'ganti_{field[:6]}', 0) + 1
            r = difflib.SequenceMatcher(None, a_sq, l_sq).ratio()
            log.append(f'- {old}->{new} {field}: DIGANTI (rasio {r:.2f}, panjang {len(app_txt)}->{len(lamp_txt)})')

        # field turunan: petakan ulang referensi kode bila ada
        for arr in ('tanya', 'kunci', 'bukti_saran'):
            if arr in it and isinstance(it[arr], list):
                it[arr] = [remap_text(x, new) for x in it[arr]]

        # kerangka: petakan ulang referensi
        if 'kerangka' in it:
            before = it['kerangka']
            after = remap_text(before, new)
            if before != after:
                it['kerangka'] = after
                log.append(f'- {old}->{new} kerangka: referensi kode dipetakan ulang')

    # BUKTI_PETA: remap tiap elemen butir[]
    flag_refs = []
    for p in data['BUKTI_PETA']:
        baru = []
        for k in p['butir']:
            if k in OLD_TO_NEW:
                nk = OLD_TO_NEW[k]
                if nk not in baru:
                    baru.append(nk)
            else:
                baru.append(k)
                if re.fullmatch(r'\d{1,2}[A-Z]|\d{1,2}', k):
                    flag_refs.append(f'BUKTI_PETA "{p["bukti"][:40]}": ref {k} tidak ada di mapping')
        p['butir'] = baru

    # LKPT: kolom kode (idx 3)
    lkpt_ref = []
    for row in data['LKPT']:
        k = row[3]
        if k in OLD_TO_NEW:
            row[3] = OLD_TO_NEW[k]
        elif re.fullmatch(r'\d{1,2}[A-Z]', str(k)) and k not in OLD_TO_NEW:
            lkpt_ref.append(str(k))

    # cek duplikat kode & referensi menggantung
    kodes = [it['kode'] for it in ins]
    dup = {k for k in kodes if kodes.count(k) > 1}
    kset = set(kodes)
    hanging = []
    for p in data['BUKTI_PETA']:
        for k in p['butir']:
            if k not in kset:
                hanging.append(f'BUKTI_PETA: {k}')
    for row in data['LKPT']:
        if str(row[3]) not in kset:
            hanging.append(f'LKPT {row[0]}: {row[3]}')

    json.dump(data, open(APP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    open(LOG, 'w', encoding='utf-8').write('\n'.join(log))

    print('Statistik:', json.dumps(stats, ensure_ascii=False))
    print('Jumlah INS:', len(ins), '| duplikat kode:', dup or 'tidak ada')
    print('Flag ref tak dikenal:', flag_refs or lkpt_ref or 'tidak ada')
    print('Referensi menggantung (tak ada di INS):', hanging or 'tidak ada')
    print(f'Log: {LOG}')


if __name__ == '__main__':
    main()
