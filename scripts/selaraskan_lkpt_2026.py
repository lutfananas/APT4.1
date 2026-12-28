#!/usr/bin/env python3
"""Selaraskan tabel LKPT di accreditation.json dengan Panduan Penyusunan LKPT
Lampiran 4b PerBAN-PT No. 19/2026 (IAPT 4.1). Idempoten.

- Kode L01..L24 TIDAK diganti (kunci isian di database & folder Drive); tabel baru memakai L25..L29.
- Urutan LKPT mengikuti urutan panduan.
- Spesifikasi lama yang susunannya berubah/dihapus disimpan di LKPT_ARSIP agar isian lama tetap terbaca.
Jalankan: python3 -I scripts/selaraskan_lkpt_2026.py
"""
import copy
import glob
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(ROOT, 'src/data/accreditation.json')
VERSI = '19/2026'
d = json.load(open(PATH, encoding='utf-8'))
info = {r[0]: r for r in d['LKPT']}
grid = d['LKPT_GRID']

# ---------- arsip format lama ----------
arsip = d.setdefault('LKPT_ARSIP', {})
for kode, ke in (('L05', 'L05'), ('L06', 'L06'), ('L13', 'L18'), ('L17', 'L17'), ('L18', 'L18'), ('L19', 'L19'), ('L22', 'L21')):
    if kode not in arsip:
        arsip[kode] = {'ke': ke, 'nama': f'{info[kode][1]} · {info[kode][2]}', 'grid': grid[kode]}


def c(key, label, w=None, num=False, group=None, no=None):
    o = {'key': key, 'label': label}
    if group:
        o['group'] = group
    if num:
        o['num'] = True
    if w:
        o['w'] = w
    if no is not None:
        o['no'] = no
    return o


def tahun(group, w=66):
    return [c('ts2', 'TS-2', w, True, group), c('ts1', 'TS-1', w, True, group), c('ts', 'TS', w, True, group)]


# ---------- tabel baru ----------
grid['L25'] = {'mode': 'dynamic', 'minRows': 3, 'columns': [
    c('lembaga', 'Lembaga', 170), c('jenis', 'Jenis Sertifikasi', 160), c('lingkup', 'Lingkup (PT/Fakultas/Unit)', 140),
    c('tingkat', 'Tingkat (Nas/Intl)', 110), c('masa', 'Masa Berlaku', 120)]}
grid['L26'] = {'mode': 'dynamic', 'minRows': 3, 'columns': [
    c('lembaga', 'Lembaga Akreditasi Internasional', 180), c('prodi', 'Program Studi', 160), c('status', 'Status/ Peringkat', 120),
    c('masa', 'Masa Berlaku', 120), c('ket', 'Keterangan', 160)]}
SUMBER = [{'key': 'dn', 'label': 'Lembaga dalam negeri (diluar PT)'}, {'key': 'ln', 'label': 'Lembaga luar negeri'},
          {'key': 'pt', 'label': 'Perguruan tinggi atau mandiri'}]
for kode, judul in (('L27', 'Jumlah Judul Penelitian'), ('L29', 'Jumlah Judul PkM')):
    grid[kode] = {'mode': 'fixed', 'firstCol': 'Sumber Pembiayaan', 'rows': [dict(x) for x in SUMBER],
                  'columns': tahun(judul) + [c('jumlah', 'Jumlah', 84, True)]}
grid['L28'] = {'mode': 'dynamic', 'minRows': 3, 'columns': [
    c('nama', 'Nama Dosen Tetap', 170), c('judul', 'Judul Artikel yang Disitasi (Jurnal, Volume, Tahun, Nomor, Halaman)', 330),
    c('sitasi', 'Jumlah Artikel yang Mensitasi', 118, True)]}

# ---------- tabel yang susunannya berubah ----------
grid['L05'] = {'mode': 'dynamic', 'versi': VERSI, 'minRows': 3, 'columns': [
    c('nama', 'Nama Prodi', 170), c('aktif_ts', 'Jumlah Mahasiswa Aktif saat TS', 120, True),
    c('syarat', 'Jumlah Mahasiswa memenuhi syarat', 120, True),
    c('penuhi', 'Jumlah Mahasiswa Aktif yang telah memenuhi beban belajar diluar Prodi', 170, True),
    c('pct', 'Persentase beban belajar luar Prodi (6) = (5)/(4)*100%', 140, True)],
    'footer': {'label': '', 'labelSpan': 2, 'cells': {'aktif_ts': 'Total', 'syarat': 'Total', 'penuhi': 'Rata-rata'},
               'calc': {'aktif_ts': 'sum', 'syarat': 'sum', 'pct': 'avg'}}}
grid['L06'] = {'mode': 'dynamic', 'versi': VERSI, 'minRows': 3, 'columns': [
    c('nama', 'Nama Dosen', 170), c('jabatan', 'Jabatan Akademik', 120), c('prodi', 'Program Studi Doktor', 150),
    c('bidang', 'Bidang Keahlian', 140), c('dpr', 'Jumlah DPR Tiap Prodi', 90, True),
    c('gb', 'Jumlah Guru Besar setiap Prodi', 100, True), c('pct', 'Persentase Guru Besar = (7)/(6) x 100%', 120, True)]}
TERSERAP = 'Jumlah Lulusan Terserap TS-3 sd TS-1'
grid['L17'] = {'mode': 'fixed', 'versi': VERSI, 'firstCol': 'Program Pendidikan',
    'rows': [{'key': 'sarjana', 'label': 'Sarjana/ Sarjana Terapan'}, {'key': 'd3', 'label': 'Diploma Tiga'}],
    'columns': [c('lulusan', 'Jumlah Lulusan TS-3 sd TS-1', 110, True), c('resp', 'Jumlah Responden', 100, True),
                c('a', 'A', 60, True, TERSERAP, '(5)'), c('b', 'B', 60, True, TERSERAP, ''), c('c', 'C', 60, True, TERSERAP, ''),
                c('total', 'Total (A+B+C)', 84, True, no='(6)'),
                c('pct', 'Persentase Lulusan Terserap (%) (7) = (6)/(3)*100%', 140, True, no='(7)')],
    'footer': {'label': 'Persentase responden = (4)/(3) *100%', 'labelSpan': 3, 'cells': {}, 'calc': {'resp': {'rasio': ['resp', 'lulusan']}}}}
lama18 = arsip['L18']['grid']['columns']
grid['L18'] = {'mode': 'dynamic', 'versi': VERSI, 'minRows': 3, 'tanpaNomor': True, 'picker': arsip['L18']['grid']['picker'],
    'columns': [lama18[0], lama18[1]] + tahun('Capaian', 90) + [lama18[3]]}
r19 = arsip['L19']['grid']['rows'][:7]
MM = 'Tulisan di media massa {0} (PT Vokasi: pagelaran/pameran/presentasi dalam forum di tingkat {0})'
grid['L19'] = {**arsip['L19']['grid'], 'versi': VERSI,
    'rows': r19 + [{'key': 'nc_wil', 'label': MM.format('wilayah'), 'tag': 'NC1 ='},
                   {'key': 'nc_nas', 'label': MM.format('nasional'), 'tag': 'NC2 ='},
                   {'key': 'nc_intl', 'label': MM.format('internasional'), 'tag': 'NC3 ='}],
    'footer': {'label': 'Jumlah', 'labelSpan': 2, 'cells': {}, 'calc': {k: 'sum' for k in ('ts2', 'ts1', 'ts', 'jumlah')}}}

# ---------- koreksi pada tabel yang susunannya tetap ----------
grid['L01']['footer'] = {'label': 'Jumlah', 'labelSpan': 2, 'cells': {'jumlah': 'NPS ='},
                         'calc': {x['key']: 'sum' for x in grid['L01']['columns']}}
for x in grid['L07']['columns']:
    if x.get('group'):
        x['group'] = 'Jumlah Jabatan Akademik'
grid['L07']['footer'] = {'label': 'Total Dosen Tetap dengan Jabatan Akademik', 'labelSpan': 4, 'cells': {'jumlah': 'NDT ='},
                         'calc': {k: 'sum' for k in ('gb', 'lk', 'lek', 'aa', 'tp', 'jumlah')}}
ANGKATAN = 'Jumlah Mahasiswa per Angkatan pada Tahun*)'
for kode in ('L09', 'L10', 'L11', 'L12'):
    grid[kode]['noKolom'] = False  # panduan tidak punya kolom No. — penomoran mulai dari Tahun Masuk
    for x in grid[kode]['columns']:
        if x['key'] == 'akhir':
            x['group'] = ANGKATAN
for x in grid['L10']['rows']:
    x['disable'] = [k for k in x['disable'] if k != 'lulus']
for x in grid['L11']['rows']:
    if x['key'] == 'ts6':
        x.pop('disable', None)
grid['L11']['cellTags'] = [{'row': 'ts6', 'col': 'a_ts7', 'tag': 'a1 ='}, {'row': 'ts6', 'col': 'akhir', 'tag': 'b2 ='},
                           {'row': 'ts6', 'col': 'lulus', 'tag': 'c2 ='}]
grid['L16']['footer']['calc'] = {k: 'centang' for k in ('prov', 'nas', 'intl')}
r22 = [x for x in grid['L21']['rows'] if not x.get('isian')]
grid['L21']['rows'] = r22 + [{'key': f'lain{i}', 'label': '', 'isian': True} for i in range(1, 5)]
grid['L21']['footer'] = {'label': 'Jumlah', 'labelSpan': 2, 'cells': {}, 'calc': {k: 'sum' for k in ('ts2', 'ts1', 'ts', 'jumlah')}}
for x in grid['L23']['columns']:
    if x['key'] in ('sb', 'b', 'c', 'kb'):
        x['no'] = ''
    if x['key'] == 'tl':
        x['no'] = '(11)'
grid.pop('L13', None)
grid.pop('L22', None)

# ---------- kolom hitungan otomatis + rumus yang dibaca pengisi ----------
# Mesin hitung: src/lib/lkpt-hitung.ts; indikator turunan per tabel: src/lib/lkpt-indikator.ts.
grid = d['LKPT_GRID'] = copy.deepcopy(grid)  # lepas dari objek LKPT_ARSIP (format lama tidak ikut berubah)
PANDUAN = 'Panduan LKPT (Lampiran 4b PerBAN-PT 19/2026)'
KOLOM = 'Kolom jumlah pada Panduan LKPT'
B5 = 'Lampiran PerBAN-PT 18/2024, Tabel 1 no. 5 (RPL; rumus 5 tahun, di sini 3 tahun sehingga dibagi 2)'
B1 = 'Lampiran PerBAN-PT 18/2024, Tabel 1 no. 1 (RPPM)'


def hitung(kode, sasaran, **h):
    next(x for x in grid[kode]['columns'] if x['key'] == sasaran)['hitung'] = h


def rumus(kode, *baris):
    grid[kode]['rumus'] = [dict(zip(('hasil', 'rumus', 'sumber', 'ket'), b)) for b in baris]


hitung('L01', 'jumlah', jenis='jumlah', dari=[x['key'] for x in grid['L01']['columns'] if x['key'] != 'jumlah'])
rumus('L01', ('Kolom (15) Jumlah', '(3) + (4) + … + (14), yaitu semua jenjang pada baris itu', KOLOM),
      ('Baris Jumlah', 'Jumlah baris 1 s.d. 8 pada setiap jenjang', KOLOM),
      ('NPS', 'NUnggul + NA + NBaik_Sekali + NB + NBaik + NC + NM + NK', PANDUAN))
hitung('L02', 'rasio', jenis='rasio', atas='mhs', bawah='dt')
rumus('L02', ('Kolom (6) Rasio', '1 : ((5) / (4)), yaitu jumlah mahasiswa dibagi jumlah dosen tetap', 'Butir LED 6C: RMDT = NM / NDT',
              'Contoh: 10 dosen dan 250 mahasiswa = 1 : 25.'))
for kode, a, b, n in (('L03', 'Kolom (6) Jumlah', '(4) + (5)', ''), ('L04', 'Kolom (7) Jumlah', '(4) + (5)', '')):
    hitung(kode, 'jumlah', jenis='jumlah', dari=['dok', 'mgt'])
    rumus(kode, (a, b + ', yaitu Doktor + Magister', KOLOM))
grid['L03']['rumus'] += [{'hasil': 'Total(4) dan Total(6)', 'rumus': 'Jumlah kolom (4) dan jumlah kolom (6) semua program studi', 'sumber': PANDUAN}]
grid['L03']['footer'] = {'label': '', 'labelSpan': 3, 'cells': {'dok': 'Total(4):', 'jumlah': 'Total(6):'}, 'calc': {'dok': 'sum', 'jumlah': 'sum'}}
hitung('L06', 'pct', jenis='persen', atas='gb', bawah='dpr')
rumus('L06', ('Kolom (8) Persentase Guru Besar', '(7) / (6) × 100%', PANDUAN))
hitung('L05', 'aktif_ts', jenis='ambil', tabel='L02', cocok='nama', kolom='mhs')
hitung('L05', 'pct', jenis='persen', atas='penuhi', bawah='syarat')
rumus('L05', ('Kolom (3) Mahasiswa aktif', 'Diambil dari Tabel II-1.A.1 (L02) kolom (5) bila nama prodinya sama persis', PANDUAN + ', keterangan d',
              'Bila nama prodi tidak ditemukan atau ada dua yang sama, kolom ini diisi sendiri.'),
      ('Kolom (6) Persentase', '(5) / (4) × 100%', PANDUAN),
      ('Total', 'Jumlah kolom (3) dan jumlah kolom (4)', PANDUAN),
      ('Rata-rata', 'Jumlah persentase kolom (6) dibagi banyaknya prodi yang terisi', PANDUAN))
hitung('L07', 'jumlah', jenis='jumlah', dari=['gb', 'lk', 'lek', 'aa', 'tp'])
rumus('L07', ('Kolom (10) Jumlah', '(5) + (6) + (7) + (8) + (9)', KOLOM),
      ('Baris total', 'Jumlah semua prodi pada setiap jabatan', PANDUAN), ('NDT', 'Jumlah kolom (10) semua prodi', PANDUAN))
MINUS = 'Tanpa tanda = turun; tanda minus = naik. Isi 0 bila memang tidak ada; sel kosong membuat baris tidak dihitung.'
hitung('L08', 'pct', jenis='turun', dari=['ts2', 'ts1', 'ts'], objek='lulusan')
rumus('L08', ('Kolom (8) Persentase penurunan', '−( ((6) − (5)) / (5) + ((7) − (6)) / (6) ) / 2 × 100%, yaitu rata-rata penurunan tahunan TS-2 → TS-1 → TS', B5, MINUS))
hitung('L15', 'pct', jenis='turun', dari=['ts4', 'ts3', 'ts2', 'ts1', 'ts'], objek='mahasiswa baru')
rumus('L15', ('Kolom (10) Persentase penurunan', '−( ((6) − (5)) / (5) + ((7) − (6)) / (6) + ((8) − (7)) / (7) + ((9) − (8)) / (8) ) / 4 × 100%, yaitu rata-rata penurunan tahunan TS-4 → TS', B1, MINUS))
rumus('L16', ('NA1, NB1, NC1', 'Banyaknya tanda √ pada kolom (4), (5), dan (6)', PANDUAN))
hitung('L17', 'total', jenis='jumlah', dari=['a', 'b', 'c'])
hitung('L17', 'pct', jenis='persen', atas='total', bawah='lulusan')
rumus('L17', ('Kolom (6) Total', 'A + B + C', PANDUAN), ('Kolom (7) Persentase lulusan terserap', '(6) / (3) × 100%', PANDUAN),
      ('Persentase responden', 'Jumlah kolom (4) / jumlah kolom (3) × 100%', PANDUAN))
for kode in ('L27', 'L29', 'L19', 'L21'):
    hitung(kode, 'jumlah', jenis='jumlah', dari=['ts2', 'ts1', 'ts'], objek='lulusan')
    rumus(kode, ('Kolom (6) Jumlah', '(3) + (4) + (5), yaitu TS-2 + TS-1 + TS', KOLOM))
    if kode in ('L19', 'L21'):
        grid[kode]['rumus'].append({'hasil': 'Baris Jumlah', 'rumus': 'Jumlah semua baris pada setiap tahun', 'sumber': KOLOM})
grid['L14']['seratus'] = grid['L23']['seratus'] = ['sb', 'b', 'c', 'kb']
rumus('L14', ('Pemeriksaan tiap baris', '(3) + (4) + (5) + (6) harus 100%', 'Pemeriksaan aplikasi'))
rumus('L23', ('Pemeriksaan tiap baris', 'SB + B + C + KB harus 100%', 'Pemeriksaan aplikasi'),
      ('Kolom (8)–(10) Keterwakilan', 'Jumlah responden / jumlah seluruh anggota kelompok itu × 100%', 'Judul kolom panduan',
       'Diisi sendiri karena jumlah seluruh anggota kelompok tidak ada di tabel ini.'))
for kode in ('L14', 'L23'):
    for x in grid[kode]['columns']:
        if x['key'] in ('sb', 'b', 'c', 'kb', 'k_ts2', 'k_ts1', 'k_ts'):
            x['persen'] = True

# ---------- daftar tabel: [kode, nomor tabel, judul, butir LED, sumber, kolom, ketentuan, indikator versi panduan] ----------
info['L25'] = ['L25', 'Tabel 2', 'Sertifikasi eksternal', '4', 'Isian PT', 'Lembaga, jenis sertifikasi, lingkup (PT/Fakultas/Unit), tingkat (nasional/internasional), masa berlaku.', 'Sertifikasi eksternal di luar sertifikat akreditasi dari BAN-PT dan LAM, dalam lingkup PT/Fakultas/Unit.']
info['L26'] = ['L26', 'Tabel 3', 'Akreditasi internasional program studi', '4', 'Isian PT', 'Lembaga akreditasi internasional, program studi, status/peringkat, masa berlaku, keterangan.', 'Program studi terakreditasi/tersertifikasi internasional dicatat jika telah divalidasi kementerian.']
info['L27'] = ['L27', 'II-2.C.1', 'Produktivitas penelitian dosen tetap', '18A', 'PD Dikti', 'Jumlah judul penelitian TS-2, TS-1, TS menurut sumber pembiayaan: lembaga dalam negeri (di luar PT), lembaga luar negeri, perguruan tinggi atau mandiri; jumlah.', 'Penelitian dosen tetap dalam 3 tahun saat TS.']
info['L28'] = ['L28', 'II-2.D.1', 'Artikel karya ilmiah dosen tetap yang disitasi', '19', 'PD Dikti', 'Nama dosen tetap, judul artikel yang disitasi (jurnal, volume, tahun, nomor, halaman), jumlah artikel yang mensitasi.', 'Artikel yang disitasi dalam 3 (tiga) tahun terakhir.']
info['L29'] = ['L29', 'II-3.C.1', 'Produktivitas PkM dosen tetap', '22A', 'PD Dikti', 'Jumlah judul PkM TS-2, TS-1, TS menurut sumber pembiayaan: lembaga dalam negeri (di luar PT), lembaga luar negeri, perguruan tinggi atau mandiri; jumlah.', 'PkM dosen tetap dalam 3 tahun saat TS.']


def ubah(kode, tab=None, judul=None, butir=None, kolom=None, cat=None, panduan=None):
    r = info[kode][:7]
    for i, v in ((1, tab), (2, judul), (3, butir), (5, kolom), (6, cat)):
        if v is not None:
            r[i] = v
    if panduan:
        r.append(panduan)
    info[kode] = r


ubah('L02', cat='Dosen tetap: penuh waktu, beban kerja ≥ 12 sks, memiliki jabatan akademik. Mahasiswa (reguler dan transfer) terdaftar di PD Dikti selama masa tempuh kurikulum. Rasio dihitung pada program utama (Sarjana), di luar prodi PJJ. Ambang Unggul: rasio mahasiswa/dosen tetap di antara 15 dan 40.')
ubah('L05', kolom='Nama prodi, jumlah mahasiswa aktif saat TS, jumlah mahasiswa memenuhi syarat, jumlah mahasiswa aktif yang telah memenuhi beban belajar di luar prodi, persentase = (5)/(4) × 100%; total dan rata-rata.',
     cat='Sarjana/Sarjana Terapan dan Diploma Tiga minimal 10 sks; Diploma Dua dan Diploma Satu minimal 5 sks. Syarat mahasiswa ditetapkan perguruan tinggi. Jumlah mahasiswa aktif diambil dari Tabel II-1.A.1. Lampirkan bukti konversi sks, buku pedoman konversi, dan kurikulum prodi. Ambang Unggul: lebih dari 10%.')
ubah('L06', judul='Jabatan akademik guru besar prodi doktor', kolom='Nama dosen, jabatan akademik, program studi doktor, bidang keahlian, jumlah DPR tiap prodi, jumlah Guru Besar setiap prodi, persentase Guru Besar = (7)/(6) × 100%.',
     cat='Satu baris per dosen. Diisi bila perguruan tinggi menyelenggarakan program doktor.')
ubah('L10', tab='II-1.C.2')
ubah('L11', cat='Tidak termasuk mahasiswa transfer. Baris TS-7 khusus prodi yang mulai menerima mahasiswa pada 2023/2024; prodi yang menerima mahasiswa sebelumnya memakai masa tempuh sampai TS-6. Huruf penanda harus tetap tercantum — pada tabel panduan tertulis a1, b2, c2 (baris TS-6), sedangkan catatannya menyebut a1, b1, c1. Ambang Unggul: PK2MTK lebih dari 60%.')
ubah('L12', tab='II-1.C.3', judul='Kelulusan ≤ 2× masa tempuh · Diploma Tiga', kolom='Jumlah mahasiswa per angkatan masuk TS-5 s.d. TS pada awal TS-5 s.d. akhir TS, jumlah lulusan s.d. akhir TS.',
     cat='Diisi bila ada program D3. Baris TS-5 khusus prodi yang mulai menerima mahasiswa pada 2023/2024; prodi yang menerima mahasiswa sebelumnya memakai masa tempuh sampai TS-4.')
ubah('L16', butir='15A', cat='Tiga tahun terakhir. Beri tanda √ pada kolom tingkat yang sesuai — NA1, NB1, NC1 dihitung otomatis dari jumlah tanda.', panduan='15B')
ubah('L17', judul='Keterserapan lulusan', butir='15A', kolom='Per program pendidikan: jumlah lulusan TS-3 s.d. TS-1, jumlah responden, jumlah lulusan terserap (A, B, C), total, persentase = (6)/(3) × 100%; persentase responden = (4)/(3) × 100%.',
     cat='A = mendapat pekerjaan, B = melanjutkan studi, C = berwirausaha; ≤ 1 tahun setelah lulus, pada program utama. Responden minimal 50% dari total lulusan 3 tahun terakhir. Sumber: tracer study tahunan dengan data sahih terperinci. Ambang Unggul: PLLK lebih dari 20%.', panduan='15C')
ubah('L18', kolom='Pilih salah satu: bidang pendidikan, penelitian, atau PkM. Bentuk pengakuan kompetensi lulusan sesuai Renstra (lokal/nasional/internasional), target, capaian TS-2, TS-1, TS, bukti capaian.',
     cat='Tiga tahun terakhir. Sertakan bukti sahih pengakuan oleh pemerintah, masyarakat, dan DUDIK. Ambang Unggul: minimal tiga dari empat aspek sesuai fokus misi.')
ubah('L19', butir='18B, 18C', kolom='Jumlah judul TS-2, TS-1, TS untuk jurnal nasional tidak terakreditasi, nasional terakreditasi, internasional, internasional bereputasi, seminar wilayah/nasional/internasional, media massa wilayah/nasional/internasional.',
     cat='RLP = (NA2 + NA3 + NA4 + NB2 + NB3 + NC2 + NC3 + ND) / NDT × 100. ND (buku ber-ISBN) tidak ada di tabel panduan — catat di kolom Catatan. Ambang Unggul: RLP ≥ 100%.')
ubah('L20', butir='23A, 23B')
ubah('L21', judul='Karya dosen tetap yang terekognisi/diterapkan masyarakat', butir='19, 22B, 23A, 23B', panduan='19, 22B, 23B',
     kolom='Jumlah TS-2, TS-1, TS untuk paten, paten sederhana, merek, indikasi geografis, desain industri, desain tata letak sirkuit, rahasia dagang, perlindungan varietas tanaman, hak cipta, dan jenis lainnya.',
     cat='Satu tabel gabungan untuk hasil penelitian dan PkM, 3 tahun terakhir. Baris kosong dipakai untuk jenis lain (mis. teknologi tepat guna, produk, karya seni, rekayasa sosial) — tulis sendiri namanya. Ambang Unggul: gabungan RRD + RHKI ≥ 100%.')
ubah('L23', panduan='38')

URUT = ['L01', 'L25', 'L26', 'L02', 'L03', 'L04', 'L06', 'L05', 'L07', 'L08', 'L09', 'L10', 'L11', 'L12', 'L18', 'L14', 'L15', 'L16', 'L17',
        'L27', 'L19', 'L28', 'L29', 'L20', 'L21', 'L23', 'L24']
d['LKPT'] = [info[k] for k in URUT]
d['LKPT_GRID'] = {k: grid[k] for k in sorted(grid)}
assert sorted(URUT) == sorted(grid), set(URUT) ^ set(grid)

# ---------- rujukan tabel pada butir LED ----------
TABEL = {'4': 'Tabel 1, Tabel 2, Tabel 3', '12A': 'II-1.C.2, II-1.C.3, II-1.C.4', '18A': 'II-2.C.1', '18B': 'II-2.C.2', '19': 'II-2.D.1, Tabel 22',
         '22A': 'II-3.C.1', '22B': 'Tabel 22', '23A': 'Tabel 21, Tabel 22', '23B': 'Tabel 21, Tabel 22', '32B': 'Tabel 24'}
GANTI = {
    '10A': [('II-1.C.2 sampai C.6', 'II-1.C.2 sampai C.4')],
    '12A': [('II-1.C.2 sampai C.6', 'II-1.C.2 sampai C.4')],
    '17A': [('Tabel LKPT 22 (butir 18A-18B) dan Tabel II-2.C.2 (butir 18C)', 'Tabel LKPT II-2.C.1 (butir 18A) dan Tabel II-2.C.2 (butir 18B-18C)')],
    '18A': [('Tabel LKPT 22', 'Tabel LKPT II-2.C.1')],
    '18B': [('Tabel LKPT 22', 'Tabel LKPT II-2.C.2')],
    '18C': [('Tabel LKPT 22 butir 18A', 'Tabel LKPT II-2.C.1 butir 18A')],
    '19': [('Tabel LKPT 22', 'Tabel LKPT II-2.D.1 dan Tabel 22')],
    '32B': [('LKPT Tabel 23', 'LKPT Tabel 24'), ('serta Tabel 23', 'serta Tabel 24')],
    '34': [('butir 32B (Tabel 23)', 'butir 32B')],
}
# Bukti wajib yang menyebut nama tabel. 12A hanya berganti judul (nama lama dikenali di BUKTI_NAMA_LAMA,
# src/lib/accreditation.ts); 18A & 18B kini meminta tabel lain; 19 mendapat tambahan tabel sitasi.
BUKTI = {
    '12A': ['Tabel LKPT II-1.C.2 s.d. II-1.C.4', 'Unduhan data kelulusan PD Dikti', 'Lembar perhitungan RPL, PKMTK, PK2MTK'],
    '18A': ['Laporan analisis luaran penelitian', 'Repositori terbuka (open access)', 'Rekap realisasi dana penelitian', 'Tabel LKPT II-2.C.1'],
    '18B': ['Tabel capaian vs target penelitian', 'Data SINTA/PD Dikti', 'Tabel LKPT II-2.C.2'],
    '19': ['Sertifikat HKI (paten, hak cipta, dll.)', 'Data sitasi/h-index (SINTA, Scopus)', 'Tabel LKPT 22', 'Tabel LKPT II-2.D.1'],
}
py = {f: open(f, encoding='utf-8').read() for f in glob.glob(os.path.join(ROOT, 'scripts/kerangka_v2/*.py'))}
for b in d['INS']:
    if b['kode'] in TABEL:
        b['tabel_lkpt'] = TABEL[b['kode']]
    b['bukti_saran'] = BUKTI.get(b['kode'], b['bukti_saran'])
    baru = b['kerangka']
    for a, z in GANTI.get(b['kode'], []):
        baru = baru.replace(a, z)
    if baru != b['kerangka']:
        print('kerangka', b['kode'])
        for lama_p, baru_p in zip(b['kerangka'].split('\n'), baru.split('\n')):
            if lama_p != baru_p:
                kena = [f for f, t in py.items() if lama_p in t]
                print('   sumber:', [os.path.basename(f) for f in kena] or 'TIDAK DITEMUKAN')
                for f in kena:
                    py[f] = py[f].replace(lama_p, baru_p)
        b['kerangka'] = baru
for f, t in py.items():
    if t != open(f, encoding='utf-8').read():
        open(f, 'w', encoding='utf-8').write(t)
with open(PATH, 'w', encoding='utf-8') as fh:
    fh.write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
print('OK', len(d['LKPT']), 'tabel')
