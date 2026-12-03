#!/usr/bin/env python3
"""Petakan bukti wajib tingkat kriteria (BUKTI) ke butir paling relevan (BUKTI_PETA).

Aturan pengguna: JANGAN SAMPAI DOBEL antar-butir, KECUALI memang diminta lebih dari satu
(item yang benar-benar mencakup dua butir). Skrip juga memverifikasi integritas:
- setiap item BUKTI[kriteria] wajib punya entri pemetaan dengan string persis sama;
- semua kode butir dalam pemetaan harus ada di INS;
- tidak boleh ada item yang dipetakan ke butir yang sudah memiliki string bukti_saran identik.
Idempoten: menjalankan ulang selalu menghasilkan BUKTI_PETA yang sama.
"""
import json, sys

PATH = '/home/z/my-project/src/data/accreditation.json'

PETA = {
    "Budaya Mutu": [
        ("Kebijakan SPMI", ["1"]),
        ("Pedoman penerapan siklus PPEPP", ["2"]),
        ("Standar, kriteria, norma dan acuan mutu", ["1"]),
        ("Pedoman pendokumentasian SPMI, organisasi pelaksana, sistem informasi SPMI dan pelaporan PD Dikti", ["1", "3"]),
        ("Bukti implementasi siklus PPEPP", ["2"]),
        ("Laporan tahunan SPMI dan RTM", ["3"]),
        ("Sertifikat akreditasi PT dan program studi", ["4"]),
    ],
    "Relevansi Pendidikan": [
        ("Kebijakan dan pedoman penyusunan, pelaksanaan, evaluasi kurikulum", ["5"]),
        ("Renstra pengembangan SDM", ["6A"]),
        ("Kebijakan pengelolaan sarpras berbasis TIK", ["9"]),
        ("Laporan tahunan evaluasi capaian kinerja pendidikan", ["12B"]),
        ("Laporan pengukuran capaian kompetensi lulusan 3 tahun terakhir", ["12C"]),
        ("Laporan tracer study dan kepuasan pengguna 3 tahun terakhir", ["14B"]),
        ("Bukti daya saing lulusan sesuai diferensiasi misi", ["14A", "15A"]),
    ],
    "Relevansi Penelitian": [
        ("Rencana induk pengembangan penelitian dan pedoman penelitian", ["16A", "16B"]),
        ("Laporan proses penelitian", ["17A"]),
        ("Laporan pelaksanaan penelitian dan luaran", ["18A"]),
        ("Laporan perencanaan, sumber dan realisasi dana penelitian", ["18A"]),
        ("Laporan pengakuan luaran penelitian", ["19"]),
        ("Sistem informasi penelitian", ["16A"]),
    ],
    "Relevansi PkM": [
        ("Rencana induk pengembangan PkM dan pedoman PkM", ["20A", "20B"]),
        ("Laporan proses PkM", ["21A"]),
        ("Laporan pelaksanaan PkM dan luaran", ["22A"]),
        ("Laporan layanan kepakaran dan pengakuan PkM", ["21B", "23A"]),
        ("Sistem informasi PkM", ["20A"]),
    ],
    "Akuntabilitas": [
        ("Statuta, peraturan, pedoman atau panduan", ["24"]),
        ("Dokumen pengelolaan fungsional: admisi, kemahasiswaan, kurikulum, keuangan", ["29A"]),
        ("Dokumen audit mutu: sertifikat auditor, persiapan, pelaksanaan, laporan", ["25"]),
        ("Laman PT, SPADA, sharing sumber belajar, beasiswa, RPL, PKKMB, layanan mahasiswa, kurikulum, PD Dikti", ["26"]),
        ("Sertifikat akreditasi internasional dan audit keuangan", ["35"]),
    ],
    "Diferensiasi Misi": [
        ("Penetapan misi dan mekanisme perumusannya", ["36A"]),
        ("Rencana pengembangan jangka panjang, menengah, pendek", ["36B"]),
        ("Laporan evaluasi ketercapaian diferensiasi misi", ["38"]),
        ("Pengakuan stakeholder sesuai diferensiasi misi", ["39"]),
        ("Dokumen strategi pengembangan dan mitigasi risiko", ["36B"]),
    ],
}

def main():
    with open(PATH, encoding='utf-8') as f:
        d = json.load(f)

    kode_butir = {i['kode'] for i in d['INS']}
    saran_per_butir = {i['kode']: i.get('bukti_saran', []) for i in d['INS']}

    errors = []
    multi = 0
    for kr, items in PETA.items():
        sumber = d['BUKTI'].get(kr)
        if sumber is None:
            errors.append(f'Kriteria "{kr}" tidak ada di BUKTI'); continue
        terpetakan = [p[0] for p in items]
        for b in sumber:
            if b not in terpetakan:
                errors.append(f'[TAK TERPETAKAN] item BUKTI[{kr}] tidak dipetakan: {b}')
        for item, butirs in items:
            if item not in sumber:
                errors.append(f'[STRING] tidak persis sama dengan BUKTI[{kr}]: {item}')
            for k in butirs:
                if k not in kode_butir:
                    errors.append(f'[KODE] butir tidak ada: {k} (item: {item[:40]}…)')
                elif item in saran_per_butir.get(k, []):
                    errors.append(f'[CHIP GANDA] item identik dengan bukti_saran butir {k}: {item[:40]}…')
            if len(butirs) > 1:
                multi += 1
                print(f'  multi-butir ({len(butirs)}): {item[:58]}… -> {", ".join(butirs)}')
        print(f'== {kr}: {len(sumber)} item, {len(items)} entri pemetaan')

    if errors:
        print('\nGAGAL — perbaiki pemetaan:')
        for e in errors:
            print(' -', e)
        sys.exit(1)

    d['BUKTI_PETA'] = [
        {"kriteria": kr, "bukti": item, "butir": butirs}
        for kr, items in PETA.items() for item, butirs in items
    ]
    with open(PATH, 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')
    total = sum(len(v) for v in PETA.values())
    print(f'\nOK: BUKTI_PETA ditulis ({total} entri, {multi} dipetakan ke lebih dari satu butir — semua disengaja).')

if __name__ == '__main__':
    main()
