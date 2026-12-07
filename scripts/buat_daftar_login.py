#!/usr/bin/env python3
"""Daftar login tim — Aplikasi APT UNITA 2026 (sumber: scripts/seed.ts di git)."""
import sys, os

XLSX_SKILL_DIR = '/home/z/my-project/skills/xlsx'
for sub in [XLSX_SKILL_DIR, os.path.join(XLSX_SKILL_DIR, 'templates')]:
    if sub not in sys.path:
        sys.path.insert(0, sub)

from base import (FONT_NAME, NEUTRAL_600, setup_sheet, style_header_row,
                  style_data_row, font_caption, auto_fit_columns)
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment

OUT = '/home/z/my-project/download/daftar_login_tim.xlsx'

AKUN = [
    ('ppmunita', 'Admin Pusat Penjaminan Mutu', 'Admin', 'Semua kriteria + jadwal'),
    ('ppmk1',    'K.1 Budaya Mutu',             'Pengguna', 'Budaya Mutu'),
    ('ppmk21',   'K.2.1 Relevansi Pendidikan',  'Pengguna', 'Relevansi Pendidikan'),
    ('ppmk22',   'K.2.2 Relevansi Penelitian',  'Pengguna', 'Relevansi Penelitian'),
    ('ppmk23',   'K.2.3 Relevansi PkM',         'Pengguna', 'Relevansi PkM'),
    ('ppmk3',    'K.3 Akuntabilitas',           'Pengguna', 'Akuntabilitas'),
    ('ppmk4',    'K.4 Diferensiasi Misi',       'Pengguna', 'Diferensiasi Misi'),
]
SANDI = 'unita2026'

wb = Workbook()
os.makedirs(os.path.dirname(OUT), exist_ok=True)
ws = wb.active
ws.title = 'Login Tim'

headers = ['No', 'Username', 'Kata Sandi', 'Peran', 'Nama Tampilan', 'Tanggung Jawab']
last_col = len(headers) + 1  # mulai kolom B

setup_sheet(ws, title='Daftar Login Tim — Aplikasi APT UNITA 2026', last_col=last_col)

for col, h in enumerate(headers, start=2):
    ws.cell(row=4, column=col, value=h)
style_header_row(ws, row_num=4, col_start=2, col_end=last_col)

for i, (user, label, peran, kr) in enumerate(AKUN):
    r = 5 + i
    vals = [i + 1, user, SANDI, peran, label, kr]
    for col, v in enumerate(vals, start=2):
        ws.cell(row=r, column=col, value=v)
    style_data_row(ws, row_num=r, col_start=2, col_end=last_col, row_index=i)

# catatan kaki
note_row = 5 + len(AKUN) + 2
catatan = [
    'Catatan:',
    '1. Kata sandi keenam akun seragam; bagikan lewat saluran privat (WA pribadi/email), bukan grup terbuka.',
    '2. Akun Admin dapat mengakses semua kriteria dan pengaturan jadwal; akun Pengguna hanya dapat mengisi kriteria tanggung jawabnya.',
    '3. Versi statis di aptunita.pages.dev tidak memakai login; daftar ini berlaku pada aplikasi penuh (server internal dengan basis data).',
    '4. Sumber daftar: skrip seed akun (scripts/seed.ts) pada repositori.',
]
for j, t in enumerate(catatan):
    c = ws.cell(row=note_row + j, column=2, value=t)
    c.font = font_caption()
    c.alignment = Alignment(horizontal='left', vertical='center')

auto_fit_columns(ws, min_width=8, max_width=34, header_row=4, data_start_row=5)
ws.freeze_panes = 'C5'

wb.properties.creator = 'Z.ai'
wb.save(OUT)
print('Tersimpan:', OUT, '| akun:', len(AKUN), '| font:', FONT_NAME)
