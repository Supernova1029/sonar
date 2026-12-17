# Sonar — Laporan warga yang tidak tenggelam

Sonar adalah aplikasi web untuk melaporkan fasilitas umum yang rusak (jalan berlubang, lampu jalan mati, saluran
tersumbat, dan lainnya) sekaligus **mencegah laporan dobel** dan **memastikan laporan lama tidak terlupakan**.

> **Sub-tema 1 — Smart Governance & Public Service** · SDG 16 (target 16.6, 16.7, 16.10)
> Karya untuk Web Application Competition Techcomfest 2027 — *Champions of the Deep*.

- **Aplikasi:** _(tautan Vercel)_
- **Akun demo petugas:** `petugas@sonar.test` / `SonarDemo2027!`
- Laporan di peta adalah **data simulasi** untuk demo (ditandai "Data simulasi").

## Masalah

1. Warga melapor tanpa tahu apakah laporannya ditindaklanjuti.
2. Satu kerusakan dilaporkan berkali-kali, sehingga petugas sibuk memilah laporan dobel.
3. Di kanal aduan biasa, laporan lama tertimbun laporan baru dan makin tidak terlihat.

## Fitur

| Fitur | Keterangan |
| --- | --- |
| **Lapor** | Foto, kategori, dan titik di peta. Tanpa membuat akun (sesi anonim). |
| **Deteksi Sonar** ⭐ | Sebelum laporan dikirim, Sonar memindai radius 100 m. Jika kerusakan yang sama sudah dilaporkan, warga cukup menekan **Dukung**: satu laporan dobel tercegah. |
| **Indikator kedalaman** ⭐ | Makin lama dibiarkan dan makin banyak didukung, laporan makin "dalam" dan naik prioritasnya. Antrean petugas diurutkan dari yang terdalam. |
| **Pantau publik** | Status Diterima → Diproses → Selesai, foto bukti sebelum/sesudah, riwayat penanganan, dan statistik rata-rata waktu penanganan. |
| **Halaman petugas** | Login petugas untuk memproses laporan. Status Selesai **wajib** disertai foto bukti. |
| **Buka kembali** | Pelapor/pendukung bisa membuka kembali laporan yang ditandai Selesai padahal belum beres. |
| **Kode lacak** | Setiap laporan punya kode (mis. `SNR-7K2QP`) untuk dipantau dari perangkat mana pun. |

### Rumus kedalaman

```
kedalaman = bobot kategori × (100 m × hari dibiarkan + 400 m × ln(1 + dukungan))
```

- Setiap hari dibiarkan, laporan tenggelam 100 m.
- Dukungan bersifat **logaritmik**, supaya laporan dari daerah sepi tidak kalah oleh laporan yang viral.
- Kategori berbahaya (jalan berlubang, kabel, pohon) berbobot 1,5; saluran air, lampu jalan, dan sampah 1,2; lainnya 1,0.
- Zona: **Cahaya** (< 200 m) → **Senja** (< 1.000 m) → **Tengah Malam** (< 4.000 m) → **Abisal** (≥ 4.000 m).

Kedalaman dihitung di database saat dibaca (view `report_feed`), jadi selalu terbaru tanpa cron.

## Teknologi

- **Frontend:** React 19, Vite, Tailwind CSS 4, React Router, Leaflet + OpenStreetMap (peta), lucide-react (ikon)
- **Backend:** Supabase — PostgreSQL + **PostGIS** (pencarian radius `ST_DWithin`), Auth (sesi anonim & login petugas), Storage (foto), Realtime
- **Hosting:** Vercel

## Keamanan & privasi

- **Row Level Security** aktif di semua tabel. Browser hanya bisa membaca data publik.
- Semua penulisan lewat fungsi database (`create_report`, `support_report`, `update_status`, `reopen_report`)
  yang memeriksa sesi, hak akses, dan validasi di server: batas 5 laporan per 10 menit, lokasi harus di Indonesia,
  dan foto harus berada di folder milik pengunggah.
- Satu perangkat hanya bisa mendukung satu laporan sekali (primary key `report_id + user_id`).
- Identitas pelapor disimpan terpisah (`report_owners`) dan tidak pernah dibuka ke publik.
- Foto dikompres di browser lewat canvas, sehingga **metadata EXIF termasuk lokasi GPS** pengirim ikut terhapus.

## Struktur

```
src/
  pages/        Beranda, Peta, Lapor (Sonar), Detail, Pantau, Laporanku, Petugas
  components/   Komponen UI (pengukur kedalaman, badge, foto, radar)
  lib/          Klien Supabase, API, rumus kedalaman, peta, kompresi foto
supabase/
  setup.sql     Skema, RLS, fungsi, storage, realtime
  seed.sql      Data simulasi demo (Tembalang, Semarang)
```

## Menjalankan secara lokal

1. Buat project di [Supabase](https://supabase.com), lalu aktifkan **Authentication → Sign In / Providers →
   Allow anonymous sign-ins**.
2. Buat user petugas di **Authentication → Users → Add user** (`petugas@sonar.test`, centang *Auto Confirm*).
3. Jalankan `supabase/setup.sql`, lalu `supabase/seed.sql` di **SQL Editor**.
4. Salin `.env.example` menjadi `.env.local` dan isi URL serta anon/publishable key.
5. Jalankan:

```bash
npm install
npm run dev
```
