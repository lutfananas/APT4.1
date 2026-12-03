#!/usr/bin/env python3
"""Bangun data per butir dari baris tabel Lampiran 3c lalu bandingkan dengan
src/data/accreditation.json.

Output:
- /tmp/l3c_parsed.json  : record per butir {nomor, parts:[{label,aspek,sumber,deskripsi}]}
- /tmp/laporan_bandingkan.md : laporan perbandingan per field
Ringkasan dicetak ke stdout.
"""
import json, re, unicodedata, difflib

ROWS = '/tmp/l3c_rows.json'
APP = '/home/z/my-project/src/data/accreditation.json'
PARSED = '/tmp/l3c_parsed.json'
REPORT = '/tmp/laporan_bandingkan.md'


def norm(s: str) -> str:
    s = unicodedata.normalize('NFKC', s or '')
    s = (s.replace('\u2019', "'").replace('\u2018', "'").replace('\u201c', '"')
          .replace('\u201d', '"').replace('\u2013', '-').replace('\u2014', '-')
          .replace('\u2212', '-').replace('\u00a0', ' ').replace('\u2265', '>=')
          .replace('\u2264', '<='))
    s = re.sub(r'\s+', ' ', s).strip().lower()
    return s


def squash(s: str) -> str:
    return re.sub(r'[\s]+', '', norm(s))


def build_records(rows):
    recs, cur, order = {}, None, []
    for r in rows:
        c = ['' if x is None else str(x) for x in r['cells']]
        nomor = c[4].strip()
        aspek = c[5].strip()
        if c[0].strip().lower() == 'kriteria':      # header halaman
            continue
        if not any(x.strip() for x in c):
            continue
        if nomor.isdigit():
            cur = {'nomor': int(nomor), 'parts': []}
            recs[cur['nomor']] = cur
            order.append(cur['nomor'])
        elif cur is None:
            continue
        if aspek:
            m = re.match(r'^([A-Z])[).]\s', aspek)
            if m:                                    # sub-butir baru A/B/C
                cur['parts'].append({'label': m.group(1), 'aspek': aspek,
                                     'sumber': c[6].strip(), 'deskripsi': c[7].strip()})
            else:                                    # lanjutan teks part terakhir
                if cur['parts']:
                    p = cur['parts'][-1]
                    p['aspek'] += ' ' + aspek
                    if c[6].strip():
                        p['sumber'] += ' ' + c[6].strip()
                    if c[7].strip():
                        p['deskripsi'] += ' ' + c[7].strip()
                else:
                    cur['parts'].append({'label': '', 'aspek': aspek,
                                         'sumber': c[6].strip(), 'deskripsi': c[7].strip()})
        elif c[7].strip() and cur['parts']:          # hanya deskripsi berlanjut
            p = cur['parts'][-1]
            p['deskripsi'] += ' ' + c[7].strip()
            if c[6].strip():
                p['sumber'] += ' ' + c[6].strip()
    json.dump(recs, open(PARSED, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return recs, order


def load_app():
    data = json.load(open(APP, encoding='utf-8'))
    for v in data.values():
        if isinstance(v, list) and v and isinstance(v[0], dict) and 'kode' in v[0]:
            return v
    raise SystemExit('list butir tidak ketemu')


def cmp_field(app_txt, lamp_txt):
    a, l = squash(app_txt), squash(lamp_txt)
    if not l:
        return 'lampiran_kosong', 0.0
    if not a:
        return 'app_kosong', 0.0
    if a == l:
        return 'sama', 1.0
    if a in l or l in a:
        return 'kontain', 1.0
    r = difflib.SequenceMatcher(None, a, l).ratio()
    return ('mirip' if r >= 0.93 else 'BEDA'), r


def first_div(app_txt, lamp_txt, ctx=70):
    a, l = squash(app_txt), squash(lamp_txt)
    n = min(len(a), len(l))
    i = next((k for k in range(n) if a[k] != l[k]), n)
    lo, hi = max(0, i - ctx), min(n, i + ctx)
    return f'APP : …{a[lo:hi]}…\nLMP : …{l[lo:hi]}…'


def main():
    rows = json.load(open(ROWS, encoding='utf-8'))
    recs, order = build_records(rows)
    total_parts = sum(len(r['parts']) for r in recs.values())
    print(f'Lampiran: {len(recs)} butir, {total_parts} part sub-butir '
          f'(nomor {order[0]}–{order[-1]})')

    app = load_app()
    print(f'Aplikasi : {len(app)} entri butir')

    rep = ['# Laporan perbandingan accreditation.json vs Lampiran 3c', '']
    stats = {'aspek': {}, 'ambang_u': {}, 'sumber_data': {}}
    beda_list = []

    def kode_split(kode):
        m = re.match(r'^(\d+)([A-Z])?$', kode)
        return (int(m.group(1)), m.group(2)) if m else (None, None)

    unmatched = []
    for it in app:
        kode = it.get('kode', '?')
        nomor, label = kode_split(kode)
        rec = recs.get(nomor)
        part = None
        if rec:
            if label:
                part = next((p for p in rec['parts'] if p['label'] == label), None)
            elif len(rec['parts']) == 1:
                part = rec['parts'][0]
            else:
                part = rec['parts'][0] if rec['parts'] else None
                unmatched.append(f'{kode}: butir {nomor} punya {len(rec["parts"])} part '
                                 f'(label {[p["label"] for p in rec["parts"]]}) — dipakai part pertama')
        if part is None:
            unmatched.append(f'{kode}: TIDAK ADA di lampiran')
            rep.append(f'## {kode}\n- TIDAK ADA padanannya di Lampiran 3c\n')
            continue

        rep.append(f'## Butir {kode}')
        for field, lamp_key in (('aspek', 'aspek'), ('ambang_u', 'deskripsi'),
                                ('sumber_data', 'sumber')):
            st, ratio = cmp_field(it.get(field, ''), part[lamp_key])
            stats[field][st] = stats[field].get(st, 0) + 1
            if st in ('BEDA',):
                beda_list.append((kode, field, ratio))
                rep.append(f'- **{field}: BEDA** (rasio {ratio:.2f})\n'
                           f'```\n{first_div(it.get(field, ""), part[lamp_key])}\n```')
            elif st == 'kontain':
                rep.append(f'- {field}: kontain (satu memuat lain)')
            elif st == 'mirip':
                rep.append(f'- {field}: mirip (rasio {ratio:.2f}, dianggap noise)')
            else:
                rep.append(f'- {field}: {st}')
        rep.append('')

    print('\nRingkasan status per field:')
    for f, d in stats.items():
        print(f'  {f}: {d}')
    print(f'\nButir dengan BEDA: {len(beda_list)}')
    for kode, field, ratio in beda_list:
        print(f'  - {kode} ({field}, rasio {ratio:.2f})')
    if unmatched:
        print('\nCatatan pemetaan:')
        for u in unmatched:
            print('  -', u)
    open(REPORT, 'w', encoding='utf-8').write('\n'.join(rep))
    print(f'\nLaporan lengkap: {REPORT}')


if __name__ == '__main__':
    main()
