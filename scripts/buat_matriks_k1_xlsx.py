#!/usr/bin/env python3
"""Matriks Pemenuhan & Pelampauan SN Dikti Kriteria 1 UNITA — versi kerja XLSX.
Skill xlsx: templates/base.py (palet professional), sheet Matriks K1 + Rantai Regulasi.
Jalankan: python3 scripts/buat_matriks_k1_xlsx.py
"""
import sys, os
XLSX_SKILL_DIR = '/home/z/my-project/skills/xlsx'
for sub in [XLSX_SKILL_DIR, os.path.join(XLSX_SKILL_DIR, 'templates')]:
    if sub not in sys.path:
        sys.path.insert(0, sub)
from base import (FONT_NAME, PRIMARY, NEUTRAL_900, NEUTRAL_600, ACCENT_POSITIVE,
                  ACCENT_WARNING, setup_sheet, style_header_row, style_data_row,
                  auto_fit_columns)
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment

D = 'https://drive.google.com/drive/folders/'
BUKTI = {
    'kebijakan': [D + '11x6M8HvM7nHWdfD_CsrFjvCrGEDfUqe1', 'B1.4 Kebijakan Mutu 2020-2026'],
    'standar': [D + '1I55T51IUX5OPeJaE7lzyy-jnJ0gDFQgH', 'B1.5 Standar Mutu 2024-2026'],
    'pendok': [D + '11RRu3-AgG_XA0DGOr3TayoGmIjdCWfpJ', 'B1.6 Pendokumentasian SPMI 2024-2025'],
    'skPpm': [D + '1uodnNKEY0TbvuXFX3X86n-wVWjkw1LyO', 'B1.1 SK organisasi PPM 2024-2026'],
    'sosialisasi': [D + '1Xs3mpHRT7MfafLJX8jqH9kVcPTUbiZhw', 'B1.2 Sosialisasi standar 2023-2025'],
    'appSpmi': [D + '1pfY8YNI6INLsogYwvBB7yMYEMF39A4-n', 'B1.3 Laporan aplikasi SPMI 2024-2026'],
    'jadwal': [D + '19JN_6-jNhpRhBjw5q6ockBZcvOZRDuzl', 'B2.5 Program Kerja PPM 2023-2025'],
    'ppepp': [D + '18ZTFtAmzn92ZfxOLvrkMwG55ylc534DH', 'B2.6 Laporan PPT TA 2023-2025'],
    'ami': [D + '1ldaBdfVsOfiwJlKqFiLLiDmUOPT3gQNA', 'B2.1 Laporan AMI TA 2023-2025'],
    'ptk': [D + '1VGdTc-MFQA_-jHoZfMimkJdAFlHbtGwF', 'B2.2 Laporan PTK tahunan 2022-2025'],
    'rtm': [D + '1UHmXFxF5qE6wSqezJuS4fT0YBE5brUAN', 'B2.3 Notulensi RTM 2023-2025'],
    'skRevisi': [D + '1x6_ruVFx9h_yloFu5fJQRUEFgk0TzdvZ', 'B2.4 SK revisi standar 2025'],
    'lapTahunan': [D + '1_uVnIPMrBddD0ZV-MquuGD62sfwc9mji', 'B3.1 Laporan tahunan SPMI'],
    'pdDikti': [D + '13aOmcfjU49hwbdjFv9sGddqegt_r7xvM', 'B3.2 Pendokumentasian & PD Dikti'],
    'dashboard': [D + '18iKW0I8GxrEVde97PTA9Mx9PDpMnYYwn', 'B3.3 Dashboard sistem informasi mutu'],
}

MATRIKS = [
    (1, 'Butir 1 (masukan)', 'PT wajib melaksanakan SPMI dengan tata kelola yang baik (Permendiktisaintek 39/2025 Ps. 67 ayat 1).', 'Pernyataan dan Kebijakan Mutu: SK Rektor No. A/002.C/KEP/UNITA/I/2026 (versi 2020, 2024-2025).', 'kebijakan', 'Memenuhi SN Dikti', 'Kebijakan 2026 merujuk Pasal 65-67 39/2025, PPEPP, triangulasi PD Dikti.'),
    (2, 'Butir 1 (masukan)', 'Standar PT memuat pelampauan tingkat mutu & keluasan substansi (Ps. 64 ayat 2; IAPT butir 1: standar melampaui SN Dikti).', 'Standar Mutu: SK Rektor No. A/002.D/KEP/UNITA/I/2026 — 3 standar utama + 9 tambahan (pelampauan), total 33 standar, kode unik, template 9 bagian.', 'standar', 'MELAMPAUI SN Dikti', 'Pelampauan keluasan substansi tertulis eksplisit dalam dokumen.'),
    (3, 'Butir 1 (masukan)', 'SOP/tata kelola SPMI akuntabel & konsisten minimal 3 tahun (IAPT butir 1 poin 2).', 'Manual Mutu SK Rektor No. A/002.B/KEP/UNITA/I/2025; SK Formulir Mutu 2025; Mekanisme Pendokumentasian SPMI 2024 & 2025.', 'pendok', 'Memenuhi SN Dikti', 'Manual 2025 masih rujuk Permendikbud 3/2020 — mutakhirkan ke 39/2025.'),
    (4, 'Butir 1 (masukan)', 'Organisasi pelaksana SPMI berfungsi (IAPT I.A.a.2).', 'SK organisasi PPM & GPM/UPM fakultas 2024, 2025, 2026.', 'skPpm', 'Memenuhi SN Dikti', 'Berkas hasil pindaian — sediakan nomor SK terbaca untuk verifikator.'),
    (5, 'Butir 1 (masukan)', 'Standar telah disosialisasikan ke pemangku kepentingan (IAPT butir 1 poin 1).', 'Undangan, daftar hadir, materi, foto sosialisasi 2023-2025.', 'sosialisasi', 'Memenuhi SN Dikti', 'Terdokumentasi 3 tahun berturut-turut.'),
    (6, 'Butir 1-3', 'Pelaporan data SPMI via aplikasi SPMI Kemdiktisaintek secara berkala (IAPT butir 3).', 'Tangkapan laporan aplikasi SPMI Kemdiktisaintek 2024, 2025, 2026.', 'appSpmi', 'Memenuhi SN Dikti', '3 tahun tanpa putus; simpan tangkapan status valid.'),
    (7, 'Butir 2 (proses)', 'Siklus PPEPP 5 tahap, minimal 3 tahun konsisten (Ps. 68 ayat 1; IAPT butir 2).', 'Program Kerja PPM 2023, 2024, 2025 (jadwal siklus tahunan).', 'jadwal', 'Memenuhi SN Dikti', 'Jadwal siklus tahunan terverifikasi 3 tahun.'),
    (8, 'Butir 2 (proses)', 'Bukti keberfungsian implementasi PPEPP (Ps. 68; IAPT butir 2).', 'Laporan PPT TA 2023-2024 dan TA 2024-2025.', 'ppepp', 'Perlu dilengkapi', 'Baru 2 TA — tambahkan TA 2025-2026 (syarat 3 tahun IAPT).'),
    (9, 'Butir 2 (proses)', 'Evaluasi berkala: pemantauan, evaluasi diri, AMI (Ps. 68 ayat 2).', 'Laporan AMI TA 2023-2024 dan TA 2024-2025.', 'ami', 'Perlu dilengkapi', 'AMI baru 2 TA — lengkapi TA 2025-2026.'),
    (10, 'Butir 2 (proses)', 'Pengendalian pelaksanaan standar: PTK/PTPP & status penyelesaian (Ps. 68 huruf d).', 'Laporan PTK tahunan 2022-2023, 2023-2024, 2024-2025.', 'ptk', 'Memenuhi SN Dikti', '3 TA berurutan; pertahankan keterlacakan temuan-solusi.'),
    (11, 'Butir 2 (proses)', 'Praktik baik RTM (IAPT I.C).', 'Notulensi RTM 2023, 2024, 2025 (ganjil + genap) = 6 rapat.', 'rtm', 'MELAMPAUI SN Dikti', 'RTM 2x per tahun; praktik umum PT 1x per tahun.'),
    (12, 'Butir 2 (proses)', 'Peningkatan standar berkala & berkelanjutan (Ps. 68 huruf e).', 'Paket SK revisi 2025 (standar, formulir, manual, kebijakan) + restrukturisasi total Standar Mutu 2026.', 'skRevisi', 'MELAMPAUI SN Dikti', 'Peningkatan tahunan berbentuk SK resmi; berpuncak pada 33 standar.'),
    (13, 'Butir 3 (luaran)', 'Laporan pemenuhan standar mutu & laporan tahunan SPMI (IAPT I.C).', 'Laporan tahunan implementasi SPMI TA 2023-2024 dan TA 2024-2025.', 'lapTahunan', 'Perlu dilengkapi', 'Baru 2 TA — target 3-5 TA berturut-turut.'),
    (14, 'Butir 3 (luaran)', 'Sistem informasi pendokumentasian SPMI (IAPT I.A.a.3 & I.C).', 'Dashboard "SPMI UNITA - Kesiapan Re-Akreditasi IAPT 4.1" + Pendokumentasian 2025.', 'dashboard', 'MELAMPAUI SN Dikti', 'Dashboard internal sendiri terintegrasi IAPT 4.1.'),
    (15, 'Butir 3 (luaran)', 'SPM Dikti berdasar PD Dikti, prinsip triangulasi; pelaporan tervalidasi (Ps. 66; IAPT butir 3).', 'Kombinasi B1.3 (laporan aplikasi SPMI 2024-2026) dan B3.1 (laporan tahunan).', 'pdDikti', 'Memenuhi SN Dikti', 'Triangulasi tertulis di Kebijakan Mutu 2026; pelaporan 3 tahun.'),
]

REGULASI = [
    (1, 'Permendikbud No. 3 Tahun 2020', 'Standar Nasional Pendidikan Tinggi (8 SN era lama)', 'Dasar historis; rujukan dokumen UNITA generasi 2020-2024'),
    (2, 'Permendikbud No. 5 Tahun 2020', 'Standar Kompetensi Lulusan', 'Kini terintegrasi dalam standar luaran'),
    (3, 'Permendikbudristek No. 53 Tahun 2023', 'Penjaminan Mutu Pendidikan Tinggi (SPM Dikti = SPMI + SPME)', 'Digantikan oleh Permen 39/2025'),
    (4, 'Permendiktisaintek No. 39 Tahun 2025', 'SN Dikti terbaru (Ps. 4-5), pelampauan (Ps. 64), SPMI (Ps. 66-69), unggul = melampaui (Ps. 73)', 'Regulasi acuan utama matriks'),
    (5, 'Permendiktisaintek No. 10 Tahun 2026', 'Perubahan atas 39/2025 (Ps. 14, 21, 76-79)', 'Pemutakhiran terakhir; inti SPMI tak berubah'),
    (6, 'PerBAN-PT No. 19/2026 + SE 841/2026', 'Instrumen IAPT 4.1 PTS Akademik Unggul', 'Butir 1 = Ps. 67; butir 2 = Ps. 68 Permen 39/2025'),
]

STATUS_COLOR = {'MELAMPAUI SN Dikti': ACCENT_POSITIVE, 'Memenuhi SN Dikti': PRIMARY, 'Perlu dilengkapi': ACCENT_WARNING}

wb = Workbook()
ws = wb.active
ws.title = 'Matriks K1'
headers = ['No', 'Sasaran', 'Ketentuan SN Dikti & dasar hukum', 'Perangkat & dokumen UNITA', 'Bukti dukung (folder Drive)', 'Status', 'Catatan']
last_col = len(headers) + 1
setup_sheet(ws, title='Matriks Pemenuhan & Pelampauan Standar UNITA terhadap SN Dikti - Kriteria 1 Budaya Mutu', last_col=last_col)
for c, h in enumerate(headers, 2):
    ws.cell(row=4, column=c, value=h)
style_header_row(ws, row_num=4, col_start=2, col_end=last_col)

for i, (no, sas, ket, perk, bk, st, cat) in enumerate(MATRIKS):
    r = 5 + i
    vals = [no, sas, ket, perk, BUKTI[bk][1], st, cat]
    for c, v in enumerate(vals, 2):
        ws.cell(row=r, column=c, value=v)
    style_data_row(ws, row_num=r, col_start=2, col_end=last_col, row_index=i)
    # status berwarna + link folder
    sc = ws.cell(row=r, column=7)
    sc.font = Font(name=FONT_NAME, size=11, color=STATUS_COLOR[st], bold=(st != 'Memenuhi SN Dikti'))
    lc = ws.cell(row=r, column=6)
    lc.hyperlink = BUKTI[bk][0] + '?usp=sharing'
    lc.font = Font(name=FONT_NAME, size=11, color='1284BC', underline='single')

ws.cell(row=5 + len(MATRIKS) + 1, column=2, value='Sumber: dokumen UNITA (SK A/002.B-D/KEP/UNITA), Permendiktisaintek 39/2025 jo. 10/2026, instrumen IAPT 4.1. Status per 21 Desember 2026.')
ws.cell(row=5 + len(MATRIKS) + 1, column=2).font = Font(name=FONT_NAME, size=9, color=NEUTRAL_600)
auto_fit_columns(ws, min_width=8, max_width=42, header_row=4, data_start_row=5)
ws.freeze_panes = 'C5'

ws2 = wb.create_sheet('Rantai Regulasi')
h2 = ['No', 'Regulasi', 'Substansi', 'Relevansi bagi UNITA']
setup_sheet(ws2, title='Rantai Regulasi SN Dikti & Penjaminan Mutu Pendidikan Tinggi', last_col=len(h2) + 1)
for c, h in enumerate(h2, 2):
    ws2.cell(row=4, column=c, value=h)
style_header_row(ws2, row_num=4, col_start=2, col_end=len(h2) + 1)
for i, (no, reg, sub, rel) in enumerate(REGULASI):
    r = 5 + i
    for c, v in enumerate([no, reg, sub, rel], 2):
        ws2.cell(row=r, column=c, value=v)
    style_data_row(ws2, row_num=r, col_start=2, col_end=len(h2) + 1, row_index=i)
auto_fit_columns(ws2, min_width=8, max_width=44, header_row=4, data_start_row=5)

wb.properties.creator = 'Z.ai'
OUT = '/home/z/my-project/download/Matriks_Pelampauan_SN_Dikti_Kriteria1_UNITA.xlsx'
wb.save(OUT)
print('OK ->', OUT)
