#!/usr/bin/env python3
"""Generate functions/api/gdrive_folders.ts dari scripts/gdrive_folders.json.

Tanpa kredensial — hanya nama & ID folder, aman di-commit.
Target upload di aplikasi:
  L01..L24   -> folder tabel LKPT (di dalam folder LKPT)
  L25..      -> tabel LKPT yang belum punya folder: hanya nama; dibuat server saat unggahan pertama
  B<kode>    -> folder 'Bukti Dukung' butir (mis. B1, B22A, B36A)
  K1/K21/K22/K23/K3/K4 -> folder kriteria (bukti umum tingkat kriteria)
  UMUM       -> folder Lain-lain (dokumen umum)
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = json.load(open(os.path.join(ROOT, 'scripts/gdrive_folders.json'), encoding='utf-8'))

acc = json.load(open(os.path.join(ROOT, 'src/data/accreditation.json'), encoding='utf-8'))
ada = {t['code'] for t in m['lkpt']['tables']}
baru = {r[0]: f'{r[0]} {r[2]} (butir {r[3]})'.replace('/', '-') for r in sorted(acc['LKPT']) if r[0] not in ada}

lines = [
    '/**',
    ' * Mapping TARGET upload -> ID folder Google Drive (dibuat dari Drive aktif',
    ' * via scripts/gdrive_setup_folders.py + gdrive_restructure.py).',
    ' * Tanpa kredensial — aman di-commit. Regenerasi: python3 -I scripts/gen_gdrive_map.py',
    ' */',
    'export interface GFolderMap {',
    '  targets: Record<string, { id: string; name: string; kind: "lkpt" | "butir" | "kriteria" | "umum" }>',
    '  /** kode folder kriteria (K1, K21, ...) -> nama kriteria aplikasi */',
    '  kriteriaNama: Record<string, string>',
    '  rootId: string',
    '  /** Folder induk LKPT. */',
    '  lkptId: string',
    '  /** Tabel LKPT tanpa folder tetap: kode -> nama folder (dibuat di lkptId saat unggahan pertama). */',
    '  lkptBaru: Record<string, string>',
    '}',
    '',
    'export const GDRIVE: GFolderMap = {',
    f"  rootId: {json.dumps(m['root']['id'])},",
    f"  lkptId: {json.dumps(m['lkpt']['id'])},",
    '  lkptBaru: {',
    *[f'    {json.dumps(k)}: {json.dumps(v)},' for k, v in baru.items()],
    '  },',
    '  targets: {',
]

for t in m['lkpt']['tables']:
    lines.append(f"    {json.dumps(t['code'])}: {{ id: {json.dumps(t['id'])}, name: {json.dumps(t['name'])}, kind: 'lkpt' }},")

KR_NAMA = {'K1': 'Budaya Mutu', 'K21': 'Relevansi Pendidikan', 'K22': 'Relevansi Penelitian',
           'K23': 'Relevansi PkM', 'K3': 'Akuntabilitas', 'K4': 'Diferensiasi Misi'}
for k in m['kriteria']:
    lines.append(f"    {json.dumps(k['code'])}: {{ id: {json.dumps(k['id'])}, name: {json.dumps(k['name'])}, kind: 'kriteria' }},")
    for b in k['butir']:
        code = 'B' + b['kode']
        lines.append(f"    {json.dumps(code)}: {{ id: {json.dumps(b['bukti_dukung_id'])}, name: {json.dumps(k['name'] + ' → ' + b['folder']['name'] + ' → Bukti Dukung')}, kind: 'butir' }},")

umum = m.get('umum')
if umum:
    lines.append(f"    'UMUM': {{ id: {json.dumps(umum['id'])}, name: {json.dumps(umum['name'])}, kind: 'umum' }},")

lines += ['  },', '  kriteriaNama: {']
for code, nama in KR_NAMA.items():
    lines.append(f"    {json.dumps(code)}: {json.dumps(nama)},")
lines += ['  },', '}', '']

out = os.path.join(ROOT, 'functions/api/gdrive_folders.ts')
with open(out, 'w', encoding='utf-8') as f:
    f.write('\n'.join(lines))
n = len(m['lkpt']['tables']) + sum(1 + len(k['butir']) for k in m['kriteria']) + (1 if umum else 0)
print(f'OK: {out} — {n} target upload (24 LKPT + {len(baru)} LKPT tanpa folder + 65 butir + 6 kriteria + 1 umum)')
