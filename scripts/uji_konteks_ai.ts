/**
 * Uji cepat digest "Pengetahuan Aplikasi" (konteksAplikasi) dengan data tiruan
 * yang bentuknya identik dengan struktur simpanan nyata (store.tsx).
 * Jalankan: bun run scripts/uji_konteks_ai.ts
 */
import { konteksAplikasi, stripHtml, potong, type AppDB } from '../functions/api/ai.ts'

let gagal = 0
const cek = (nama: string, ok: boolean, ekstra = '') => {
  console.log(`${ok ? '✓' : '✗'} ${nama}${ok || !ekstra ? '' : ` — ${ekstra}`}`)
  if (!ok) gagal++
}

// ---- stripHtml: img/base64 hilang, entitas dibersihkan
const html = '<p>Halo&nbsp;<b>UNITA</b></p><img src="data:image/jpeg;base64,AAAA" /><p>&amp; lanjutan</p>'
const bersih = stripHtml(html)
cek('stripHtml buang img/base64', !bersih.includes('base64') && !bersih.includes('<'), bersih)
cek('stripHtml entitas', bersih.includes('&') && bersih.includes('Halo'), bersih)

// ---- potong: batas kata + elipsis
cek('potong pendek utuh', potong('abc', 10) === 'abc')
const p = potong('kata1 kata2 kata3 kata4', 12)
cek('potong batas kata', p.endsWith('…') && !p.endsWith('kata4 …'), p)

// ---- konteksAplikasi dengan data tiruan
const db: AppDB = {
  n: 9,
  profil: {
    identitas: {
      nama_pt: 'Universitas X',
      alamat: 'Jl. Contoh No. 1',
      sk_url: 'https://drive…',
      prodi: [
        { jenjang: 'S1', prodi: 'Teknik Informatika', status: 'Unggul', sk: '123', kadaluarsa: '2029' },
        { jenjang: 'S1', prodi: 'Akuntansi', status: 'Baik', sk: '124', kadaluarsa: '2027' },
      ],
      diubah_pada: '2026-12-11',
    },
    tim: {
      anggota: [
        { nama: 'Dr. Budi', nidn: '1234', jabatan: 'Lektor', peran: 'Ketua', tanggal: '' },
        { nama: 'Dr. Ani', nidn: '5678', jabatan: 'Lektor', peran: 'Anggota', tanggal: '' },
      ],
      sk_tim_url: 'https://drive…',
    },
  },
  jadwal: { j1: { tahap: 'Isi LED', mulai: '2026-12-01', selesai: '2027-01-15', status: 'Berjalan', diubah_pada: '' } },
  naskah: { n1: { status: 'Draf', penulis: 'Tim LED', halaman: 12, draf_url: '', catatan: '' } },
  lkpt: {
    L01: {
      status: 'Terisi',
      terisi: 4,
      file_url: '',
      catatan: 'Rekap prodi dari PD Dikti',
      bukti: [],
      cells: { unggul: { s1: '2', s2: '1' }, a: { s1: '3' } },
    },
    L03: { status: 'Kosong', terisi: 0, file_url: '', catatan: '', bukti: [] },
  },
  isian: {
    '2': {
      status: 'Selesai',
      sim_u: 'ya',
      analisis:
        '<p>Budaya mutu diinternalisasi sejak 2023 melalui sosialisasi berkala, audit internal dua kali setahun, dan pelaporan PD Dikti dengan tren kepatuhan yang meningkat.</p><img src="data:image/png;base64,XX" />',
      bukti: [{ nama: 'SK Rektor SPMI.pdf', url: 'https://drive…' }],
    },
    '4': { status: 'Selesai', sim_u: '', analisis: 'x', bukti: [] }, // terlalu pendek → dilewati
  },
}

const k = konteksAplikasi(db, '4') // butir aktif = akreditasi prodi (tabel L01)
console.log('---- HASIL DIGEST ----')
console.log(k)
console.log('----------------------')

cek('PROFIL ada + prodi + tim', k.includes('PROFIL INSTITUSI') && k.includes('Teknik Informatika') && k.includes('Dr. Budi (Ketua)'))
cek('JADWAL ada', k.includes('Isi LED: 2026-12-01'))
cek('NASKAH ada', k.includes('penulis Tim LED'))
cek('LKPT ringkas', k.includes('L01 Tabel 1 — Akreditasi program studi (butir 4)') && k.includes('Rekap prodi'))
cek('LKPT detail tabel aktif', k.includes('Terakreditasi Unggul: S-1=2, S-2=1') && k.includes('ISIAN TERSEDIA PADA L01'))
cek('narasi butir lain + base64 dibuang', k.includes('BUTIR 2') && k.includes('diinternalisasi') && !k.includes('base64'))
cek('butir analisis pendek dilewati', !k.includes('BUTIR 4 —'))
cek('tanpa entri butir aktif sendiri', !k.includes(`BUTIR 4`))
cek('ukuran wajar (<20k)', k.length < 20_000, String(k.length))

process.exit(gagal ? 1 : 0)
