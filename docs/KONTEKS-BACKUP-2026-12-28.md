# Konteks Backup — APT UNITA 2026

> Snapshot konteks kerja per **28 Desember 2026**. Dokumen ini dibuat agar seluruh
> konteks proyek terbackup di GitHub dan dapat dilanjutkan dari sesi mana pun.
> **Catatan keamanan: nilai kredensial (token/PAT/key) TIDAK dicatat di repo ini** —
> hanya nama secret dan statusnya. Nilai resmi hanya disimpan di GitHub Actions
> Secrets dan Cloudflare Pages Environment Variables.

## 1. Ringkasan Proyek

| Item | Nilai |
|---|---|
| Nama | APT UNITA 2026 — Lembar Kerja Akreditasi Perguruan Tinggi (IAPT 4.1) |
| Institusi | Universitas Tulungagung (UNITA) — Pusat Penjaminan Mutu |
| Target | Terakreditasi **Unggul** (PTS Akademik, PerBAN-PT No. 35/2025) |
| Stack | Next.js + TypeScript + React, Tailwind, Cloudflare Pages Functions |
| Produksi | https://aptunita.pages.dev/ (Cloudflare Pages, project `aptunita`) |
| Repo | `lutfananas/APT4.1` (branch `main`) |
| Deploy | GitHub Actions `deploy-pages.yml` → Cloudflare Pages |
| Regulasi acuan | Permendikti 53/2023, Permen 39/2025, PerBAN-PT 35/2025 & 19/2026, Permendiktisaintek 10/2026, Panduan SAPTO 2.0 |
| Data inti | `src/data/accreditation.json` (KR, ST, BLN, BUKTI, INS, LKPT, LKPT_GRID, NASKAH, ACCOUNTS, JADWAL_DEFAULT, BUKTI_PETA) |

## 2. Fitur yang Sudah Selesai

- **Model akun multi-user + izin berjenjang** — `ACCOUNTS` di accreditation.json:
  `ppmunita` (admin, akses penuh) + akun per kriteria (`ppmk1` Budaya Mutu,
  `ppmk21` Relevansi Pendidikan, `ppmk22` Relevansi Penelitian, `ppmk23`
  Relevansi PkM, `ppmk3` Akuntabilitas, `ppmk4` Diferensiasi Misi).
  API: `functions/api/auth/*` (login/logout/me/change-password),
  `functions/api/users.ts` + `functions/api/users/[id].ts`.
- **Mode lihat lintas kriteria** — user yang tidak punya hak edit tetap dapat
  **melihat unggahan/bukti dukung dari kriteria lain** (read-only), agar tahu
  bukti apa yang sudah dimiliki kriteria lain. (commit `4047bd4`:
  `bukti-upload.tsx`, `indicator-tab.tsx`, `naskah-tab.tsx`, `ui-bits.tsx`)
- **Indikator kelengkapan bukti (status HIJAU)** — titik hijau per butir di
  daftar indikator, panel BuktiBar, chip hijau/kuning/merah di checklist,
  banner hijau + tombol upload disembunyikan saat lengkap, ringkasan
  kelengkapan 65 butir di tab Ringkasan. (commit `6c073eb`)
- **Gabungan butir bukti kriteria terakhir** — butir pengakuan masyarakat/DUDIK:
  dua butir lama ("Penghargaan/sertifikat pengakuan" dan "Surat penunjukan dari
  pemda/industri") telah **digabung menjadi satu**:
  `"Penghargaan/sertifikat pengakuan dan surat pengakuan dari pemda/industri"`
  di `bukti_saran` accreditation.json.
- **Generator Matriks Kriteria 1** — `scripts/buat_matriks_k1_docx.js` +
  `matriks_data.js` + `matriks_lib.js` (+ versi xlsx `buat_matriks_k1_xlsx.py`),
  baseline Permen 39/2025 dengan penelusuran evolusi SN Dikti
  (Permendikbud 3&5/2020 → Permendikti 53/2023 → Permen 39/2025).
- **Generator Laporan Tahunan SPMI per tahun** — `scripts/buat_laporan_tahunan_spmi.js`
  + `laporan_tahunan_data.js`, material 5 AMI tahunan (2020-2021 s.d. 2024-2025),
  mengacu Standar Mutu, kata positif ramai asesor.
- **Upload bukti ke Google Drive** — `functions/api/upload.ts`, proxy Drive v3,
  penataan folder Drive via `scripts/gdrive_*`.
- **UI LKPT, Naskah LED, Jadwal, Identitas & Tim** — kolaboratif per kriteria.

## 3. Tugas Berjalan / Backlog

1. **Verifikasi upload end-to-end** setelah rotasi kredensial Google OAuth
   (buat upload uji dari akun kriteria, cek file masuk folder Drive yang benar).
2. **Auto-refresh token Drive** — tambahkan penanganan 401 → refresh → retry di
   `functions/api/drive/*`/`_gdrive.ts`; ajak pemilik memindahkan OAuth app ke
   status "In production" agar refresh token tidak kedaluwarsa tiap 7 hari.
3. **Integrasi NVIDIA NIM ke mode edit besar** — proxy `functions/api/ai.ts`
   (server-side, secret `NVIDIA_API_KEY`; model `thinkingmachines/inkling-2-mini`,
   endpoint `https://integrate.api.nvidia.com/v1/chat/completions`, SSE streaming).
   Key tidak boleh masuk bundle frontend.
4. **Rangkaian dokumen AMI** (material = semua AMI tahunan + Standar Mutu,
   penyajian kata positif):
   - Konten PPT TA (folder Drive: <https://drive.google.com/drive/folders/1eRjJtK2GZOFE5LGhAoRNFoLve8eUsjpD?usp=sharing>)
   - Laporan AMI TA 2023-2024 dan 2024-2025 (akademik & non-akademik)
   - **Laporan tahunan SPMI dibuat per tahun** (2020-2021 … 2024-2025), selalu
     mengacu Standar Mutu (<https://ppm.unita.ac.id/dokumen-mutu-universitas-tulungagung>)
   - Sumber AMI:
     - AMI 2020-2021: <https://ppm.unita.ac.id/laporan-audit-monevin>
     - AMI 2021-2022: <https://ppm.unita.ac.id/AMIUNITA-2021>
     - AMI 2022-2023: <https://ppm.unita.ac.id/AMI-SPMI-UNITA-2023>
     - AMI 2023-2024: <https://ppm.unita.ac.id/AMI-SPMI-2O23-2024>
     - AMI 2024-2025: <https://ppm.unita.ac.id/ami-unita-206>
5. **24 tabel LKPT** dan audit 65 butir standar (generator & validator ada di `scripts/`).
6. Penyesuaian kecil: indikator "≥ 5 tahun" → "≥ 3 tahun" pada 39 butir.
7. Regulasi terbaru sudah tersedia di `upload/` untuk dipelajari:
   **Permendiktisaintek No. 10/2026**, PerBAN-PT 19/2026 IAPT 4.1 (Lampiran 3c
   PTS Akademik Unggul & Terakreditasi), Lampiran 4b Panduan LKPT 35/2025,
   Panduan Asesmen SAPTO 2.0 (14 Juli 2026), Kebijakan Akreditasi Unggul IAPT 4.1
   bagi PTN BH.

## 4. Status Kredensial (nama secret — TANPA nilai)

| Secret / Kredensial | Lokasi | Status |
|---|---|---|
| Google Client ID + Client Secret + Refresh Token (baru) | Cloudflare Pages env + GitHub Secrets | Terpasang (rotasi Des 2026; token lama revoke karena OAuth Testing kedaluwarsa 7 hari) |
| `NVIDIA_API_KEY` | Cloudflare Pages env + GitHub Actions | Terpasang (key valid) |
| GitHub PAT (baru, `ghp_…C1`) | Dipakai saat push / GitHub Actions | Aktif — PAT lama sudah dicabut |
| Cloudflare API Token | GitHub Actions `deploy-pages.yml` | Menunggu konfirmasi nilai terbaru dari pemilik |

Prosedur rotasi: berikan nilai baru → update Cloudflare Pages env & GitHub
Actions secrets → re-run deploy → uji fitur terkait (upload Drive / AI chat / push).

## 5. Catatan Teknis Penting

- **OAuth Drive**: refresh token mode "Testing" Google hanya hidup 7 hari. Jika
  upload kembali gagal `invalid_grant`, buat refresh token baru dan segera
  pindahkan OAuth app ke "In production".
- **Deploy**: semua perubahan produksi lewat commit ke `main` → GitHub Actions
  → Cloudflare Pages (`aptunita.pages.dev`). Push lokal memakai pola
  `GH_PAT=... bash scripts/gh_push.sh` (token lewat env, tidak ditulis ke disk).
- **Sandbox kerja** menyimpan salinan repo di `/home/z/my-project/`; artefak
  internal (`download/`, `upload/`, `db/`, `worklog.md`, `scripts/_riset/`)
  sengaja di-gitignore agar repo tetap bersih.
- **Skrip QA**: screenshot `scripts/t*.png`, `scripts/shot-*.png`,
  `scripts/check-slide*.png` adalah bukti uji antarmuka (login, indikator,
  popup, mobile, deck) — disertakan sebagai konteks, tanpa kredensial di dalamnya.
