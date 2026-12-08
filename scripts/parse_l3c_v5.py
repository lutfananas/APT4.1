#!/usr/bin/env python3
"""Parse Lampiran 3c PerBAN-PT 19/2026 (PTS Akademik) — v5 final.

Grid kolom dari garis vertikal rects; butir dipisah lewat token nomor (x pita
kolom Nomor, urutan 1..39 dijaga). Kata pada baris yang sama otomatis terbagi:
sebelum token → butir sebelumnya, sesudah → butir baru. Seksi A-D di kolom
aspek/deskripsi dideteksi SAAT PARSING: kata "A."-"D." yang membuka baris baru
di kolomnya dan berada di tepi kiri kolom (±14 px) memulai seksi baru.

Pemakaian:
  python3 -I scripts/parse_l3c_v5.py <pdf> <out.json>
"""
import json
import re
import sys

import pdfplumber

SEC_RE = re.compile(r'^([A-D])\.$')
NUM_RE = re.compile(r'^\d{1,2}$')


def col_edges(page) -> list:
    """Deteksi garis vertikal kolom dari rects."""
    xs = []
    for r in page.rects:
        if r['bottom'] - r['top'] < 2:
            continue
        if r['x1'] - r['x0'] < 2:
            xs.append(r['x0'])
        else:
            xs.extend([r['x0'], r['x1']])
    xs.sort()
    edges = []
    for x in xs:
        if not edges or x - edges[-1][-1] > 4:
            edges.append([x])
        else:
            edges[-1].append(x)
    return sorted(sum(e) / len(e) for e in edges)


def main():
    pdf_path, out_path = sys.argv[1], sys.argv[2]
    pdf = pdfplumber.open(pdf_path)
    edges = [e for e in col_edges(pdf.pages[1]) if e > 20]
    template = [54, 92, 170, 285, 312, 607, 672]
    cols, used = [], set()
    for t in template:
        best, bi = None, None
        for i, e in enumerate(edges):
            if i in used:
                continue
            d = abs(e - t)
            if best is None or d < best:
                best, bi = d, i
        used.add(bi)
        cols.append(edges[bi])
    bounds = [20] + cols + [900]
    names = ['kriteria', 'sasaran', 'justifikasi', 'indikator', 'aspek', 'sumber', 'deskripsi']
    nomor_lo, nomor_hi = cols[3] + 1, cols[4]
    edge_aspek, edge_desc = cols[4], cols[6]
    print('batas kolom:', [round(b) for b in bounds])

    # data[nomor kolom] = {'lines': [{'t','w','x'}], 'secs': [(idx_line, key)]}
    data = {n: {'lines': [], 'secs': []} for n in names}
    rows = {}
    cur = None
    expected_next = 1
    for pi, page in enumerate(pdf.pages):
        words = page.extract_words()
        words.sort(key=lambda w: (round(w['top']), w['x0']))
        skip_until_token = pi == 0
        for w in words:
            if w['x0'] < bounds[0] - 8:
                continue
            is_nomor = (nomor_lo <= w['x0'] <= nomor_hi and NUM_RE.match(w['text'])
                        and int(w['text']) == expected_next)
            if skip_until_token:
                if is_nomor:
                    skip_until_token = False
                else:
                    continue
            if w['top'] < 38.5 and pi > 0:
                continue
            if is_nomor:
                if cur is not None:
                    rows[cur] = {n: {'lines': [dict(e) for e in data[n]['lines']],
                                     'secs': list(data[n]['secs'])} for n in names}
                cur = int(w['text'])
                expected_next = cur + 1
                data = {n: {'lines': [], 'secs': []} for n in names}
                continue
            col = None
            for i in range(len(names)):
                if bounds[i + 1] <= w['x0'] < bounds[i + 2]:
                    col = names[i]
                    break
            if col is None or cur is None:
                continue
            d = data[col]
            lines = d['lines']
            new_line = not lines or pi != lines[-1]['p'] or w['top'] - lines[-1]['t'] > 3.0
            if new_line and col in ('aspek', 'deskripsi') and SEC_RE.match(w['text']) and w['x0'] <= (edge_aspek if col == 'aspek' else edge_desc) + 14:
                d['secs'].append((len(lines), w['text'][0]))
            if new_line:
                lines.append({'t': w['top'], 'w': [w['text']], 'x': w['x0'], 'p': pi})
            else:
                lines[-1]['w'].append(w['text'])
    if cur is not None:
        rows[cur] = {n: {'lines': [dict(e) for e in data[n]['lines']], 'secs': list(data[n]['secs'])} for n in names}
    pdf.close()

    print('butir terbaca:', sorted(rows.keys()))
    out = {}
    for n in sorted(rows):
        out[str(n)] = {}
        for k in names:
            out[str(n)][k] = re.sub(r'\s+', ' ', '\n'.join(' '.join(e['w']) for e in rows[n][k]['lines'])).strip()
        for k in ('aspek', 'deskripsi'):
            out[str(n)][k + '_secs'] = cut_secs(rows[n][k])
        print(f"  {n}: seksi aspek {sorted(out[str(n)]['aspek_secs'])} | desc {sorted(out[str(n)]['deskripsi_secs'])} "
              f"| sumber={out[str(n)]['sumber'][:22]!r}")
    json.dump(out, open(out_path, 'w'), ensure_ascii=False, indent=1)
    print('OK ->', out_path)


def cut_secs(coldata):
    """Potong lines kolom per penanda seksi → {intro/A/B/C: teks}."""
    lines = coldata['lines']
    secs = coldata['secs']
    parts = {}
    if not secs:
        txt = re.sub(r'\s+', ' ', '\n'.join(' '.join(e['w']) for e in lines)).strip()
        return {'intro': txt} if txt else {}
    if secs[0][0] > 0:
        parts['intro'] = '\n'.join(' '.join(e['w']) for e in lines[:secs[0][0]])
    for i, (start, key) in enumerate(secs):
        end = secs[i + 1][0] if i + 1 < len(secs) else len(lines)
        parts[key] = '\n'.join(' '.join(e['w']) for e in lines[start:end])
    return {k: re.sub(r'\s+', ' ', v).strip() for k, v in parts.items() if v.strip()}


if __name__ == '__main__':
    main()
