# Sonar — Laporan warga yang tidak tenggelam

Sonar adalah aplikasi web untuk melaporkan fasilitas umum yang rusak (jalan berlubang, lampu jalan mati, saluran
tersumbat, dan lainnya) sekaligus **mencegah laporan dobel** dan **memastikan laporan lama tidak terlupakan**.

> **Sub-tema 1 — Smart Governance & Public Service** · SDG 16 (target 16.6, 16.7, 16.10)
> Karya untuk Web Application Competition Techcomfest 2027 — *Champions of the Deep*.

- **Aplikasi:** https://sonar-murex-three.vercel.app
- **Akun demo petugas:** `petugas@sonar.test` / `SonarDemo2027!`
- Laporan di peta adalah **data simulasi** untuk demo (ditandai "Data simulasi"). Fotonya foto ilustrasi
  berlisensi bebas, lihat [kredit foto](#kredit-foto-data-simulasi).

## Tangkapan layar

![Beranda Sonar: laporan yang belum ditangani digambarkan sebagai pelampung yang tenggelam di penampang laut](docs/layar/beranda.webp)

*Beranda: setiap laporan yang belum ditangani adalah pelampung. Makin lama dibiarkan dan makin banyak warga yang
mendukung, makin dalam tenggelamnya.*

![Peta laporan dengan daftar yang diurutkan dari laporan terdalam](docs/layar/peta.webp)

*Peta laporan: daftar diurutkan dari yang terdalam, dan warna penanda mengikuti zona kedalaman.*

| Tebak kategori dari foto | Kedalaman di halaman laporan |
| :---: | :---: |
| <img src="docs/layar/tebak-foto.webp" width="300" alt="AI di perangkat menebak foto sebagai Jalan rusak / berlubang dengan yakin 87% dan langsung memilih kategorinya"> | <img src="docs/layar/detail.webp" width="300" alt="Halaman laporan: kedalaman 10.113 m di Zona Abisal, prioritas 1 dari 4, beserta rincian penyebabnya"> |

<sub>Foto contoh jalan berlubang: Mallikarjunasj, Wikimedia Commons, CC0.</sub>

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
| **Tebak dari foto (AI)** ⭐ | Warga cukup memotret: AI di browser menebak kategori kerusakannya. Tanpa server AI dan tanpa biaya, foto tidak dikirim ke mana pun sebelum laporan dikirim. Kalau AI ragu, Sonar memberi dua saran, bukan memaksakan tebakan. |
| **Kabar status** | Saat status laporan yang dikirim, didukung, atau dipantau berubah, muncul pemberitahuan di layar (dan notifikasi perangkat bila diizinkan). Pelapor juga dikabari saat warga lain mendukung laporannya. |
| **Pantau & pindah perangkat** | Laporan warga lain bisa dipantau tanpa harus mendukung. Laporanku bisa dibuka di HP lain lewat kode QR atau tautan, tetap tanpa akun. |
| **Bagikan** | Kirim laporan ke WhatsApp atau salin tautannya, lengkap dengan pratinjau tautan (Open Graph), agar tetangga ikut mendukung. |
| **Posisi di antrean** | Halaman laporan menunjukkan urutannya di antrean petugas (mis. ke-5 dari 36), berapa hari lagi masuk zona berikutnya, dan laporan aktif lain dalam radius 100 m. |
| **Poster QR di lokasi** | Unduh atau cetak poster A4 berkode QR untuk ditempel di lokasi kerusakan. Warga yang memindainya langsung tiba di laporan itu dan bisa menekan **Dukung**. |
| **Peta: cari, terdekat, zona rawan** | Cari laporan lewat kode atau kata, urutkan dari yang terdekat dengan lokasimu, dan lihat lapisan **Zona rawan**: petak ±275 m diwarnai menurut total kedalaman laporannya. |
| **Saran foto & dikte suara** | Sonar memberi tahu jika foto terlalu gelap, terlalu terang, atau buram (dihitung di browser). Keterangan bisa didiktekan dengan suara dalam Bahasa Indonesia. |
| **Grafik tunggakan** | Halaman Pantau menampilkan jumlah laporan yang belum selesai di akhir tiap minggu, beserta jumlah yang masuk dan selesai. |
| **Data terbuka** | Semua laporan bisa diunduh sebagai CSV atau GeoJSON (SDG 16.10, akses publik terhadap informasi). Petugas bisa mengunduh antreannya sebagai CSV. |
| **Mode tenang** | Satu tombol untuk mematikan animasi laut, ikan, dan efek muncul, bagi yang mudah pusing atau memakai HP lambat. Pilihannya tersimpan. |

### Rumus kedalaman

```
kedalaman = bobot kategori × (100 m × hari dibiarkan + 400 m × ln(1 + dukungan))
```

- Setiap hari dibiarkan, laporan tenggelam 100 m.
- Dukungan bersifat **logaritmik**, supaya laporan dari daerah sepi tidak kalah oleh laporan yang viral.
- Kategori berbahaya (jalan berlubang, kabel, pohon) berbobot 1,5; saluran air, lampu jalan, dan sampah 1,2; lainnya 1,0.
- Zona: **Cahaya** (< 200 m) → **Senja** (< 1.000 m) → **Tengah Malam** (< 4.000 m) → **Abisal** (≥ 4.000 m).

Kedalaman dihitung di database saat dibaca (view `report_feed`), jadi selalu terbaru tanpa cron.

### Cara kerja tebak dari foto

1. Foto diperkecil dan dipotong menjadi 256 × 256 piksel di browser.
2. Model gambar **MobileCLIP-S0** mengubahnya menjadi vektor 512 angka. Model berjalan dengan ONNX Runtime Web di
   Web Worker (animasi tetap mulus), diunduh sekali (±23 MB) lalu disimpan di cache browser. Tebakan berikutnya
   selesai dalam ±0,4 detik.
3. Vektor itu dibandingkan dengan vektor 46 deskripsi kategori yang dihitung sekali di komputer pengembang
   (`scripts/ai-teks.mjs` → `src/lib/ai-teks.json`), termasuk deskripsi "bukan foto kerusakan". Peluang ≥ 60%:
   kategori dipilih otomatis dan ditandai **AI**. Di bawah itu, Sonar menawarkan dua saran.

Model dipakai dalam presisi fp16 (hasilnya identik dengan fp32, ukurannya setengah). Versi int8 sengaja tidak
dipakai: pada model ini hasilnya rusak (kemiripan dengan fp32 hanya 0,05–0,39).

Uji awal (kecil) pada 8 foto kerusakan dari Wikimedia Commons, satu per kategori dan dua untuk saluran air, serta
27 gambar bukan kerusakan:

- 7 foto langsung dipilih dengan benar.
- 1 foto (got penuh sampah) diberi dua saran, dan jawaban yang benar ada di antaranya.
- Tidak ada gambar bukan kerusakan yang dipaksa masuk kategori.

## Teknologi

- **Frontend:** React 19, Vite, Tailwind CSS 4, React Router, Leaflet + OpenStreetMap (peta), lucide-react (ikon)
- **Backend:** Supabase — PostgreSQL + **PostGIS** (pencarian radius `ST_DWithin`), Auth (sesi anonim & login petugas), Storage (foto), Realtime
- **AI di browser:** ONNX Runtime Web + MobileCLIP-S0 (Apple, konversi ONNX `Xenova/mobileclip_s0`, diunduh dari
  Hugging Face; lisensi Apple ML Research, dipakai non-komersial untuk lomba)
- **Hosting:** Vercel

## Keamanan & privasi

- **Row Level Security** aktif di semua tabel. Browser hanya bisa membaca data publik.
- Semua penulisan lewat fungsi database (`create_report`, `support_report`, `update_status`, `reopen_report`)
  yang memeriksa sesi, hak akses, dan validasi di server: batas 5 laporan per 10 menit, lokasi harus di Indonesia,
  dan foto harus berada di folder milik pengunggah.
- Satu perangkat hanya bisa mendukung satu laporan sekali (primary key `report_id + user_id`).
- Identitas pelapor disimpan terpisah (`report_owners`) dan tidak pernah dibuka ke publik.
- Foto dikompres di browser lewat canvas, sehingga **metadata EXIF termasuk lokasi GPS** pengirim ikut terhapus.
- Tebakan AI dan pemeriksaan kualitas foto dihitung di perangkat warga. Tidak ada foto yang dikirim ke server mana pun sebelum laporan dikirim.
- Lokasi warga untuk urutan "Terdekat" hanya diminta saat tombolnya ditekan dan tidak pernah dikirim ke server.
- Data terbuka tidak memuat identitas pelapor. Keterangan yang diawali `= + - @` diberi tanda kutip agar tidak dijalankan sebagai rumus di Excel.

## Struktur

```
src/
  pages/        Beranda, Peta, Lapor (Sonar), Detail, Pantau, Laporanku, Petugas
  components/   Komponen UI (pengukur kedalaman, badge, foto, radar, tebak dari foto, kabar status,
                grafik tunggakan, zona rawan, dikte suara)
  lib/          Klien Supabase, API, rumus kedalaman, peta, kompresi & cek kualitas foto, AI (worker + vektor teks),
                poster QR, data terbuka (CSV/GeoJSON), mode tenang
scripts/
  ai-teks.mjs   Menghitung vektor teks kategori untuk AI (sekali saja)
supabase/
  setup.sql     Skema, RLS, fungsi, storage, realtime
  seed.sql      Data simulasi demo (Tembalang, Semarang), fotonya di public/seed/
docs/layar/     Tangkapan layar untuk README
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

## Kredit foto data simulasi

Foto pada laporan simulasi adalah **foto ilustrasi** dari Wikimedia Commons, bukan foto lokasi sebenarnya di Tembalang.
Semuanya dipotong ke 4:3 dan dikompres ke WebP (`public/seed/`). Halaman detail laporan juga mencantumkan kreditnya.

| Berkas | Pembuat | Lisensi |
| --- | --- | --- |
| [jalan-lubang](https://commons.wikimedia.org/wiki/File:Potholes_in_Bengaluru_road.jpg) | Mallikarjunasj | CC0 |
| [jalan-kerikil](https://commons.wikimedia.org/wiki/File:KM23-_Weno_Road_Restoration_Project_(7988039).jpg) | Lance Cpl. Trent A. Henry (U.S. Marine Corps) | Domain publik |
| [jalan-gorong](https://commons.wikimedia.org/wiki/File:Alliance_Enables_Local_Solution_for_Critical_Culvert_Repair_(9613616).jpg) | Cpl. Lilly Ekberg (U.S. Army) | Domain publik |
| [kabel-semrawut](https://commons.wikimedia.org/wiki/File:Pole-mounted_electrical_transformers_and_tangle_of_wires_Khulna.jpg) | TanvirSdq | CC BY-SA 4.0 |
| [kabel-tiang-miring](https://commons.wikimedia.org/wiki/File:Leaning_pylon_soggy_ground_wind.jpg) | B137 | CC0 |
| [pohon-tumbang](https://commons.wikimedia.org/wiki/File:Fallen_Tree_in_Dormer_Place,_Leamington_Spa_(1).jpg) | Vauxford | CC BY-SA 4.0 |
| [drainase-sampah](https://commons.wikimedia.org/wiki/File:Dirty_estero_(drain)_in_Manila,_Philippines_(3486251054).jpg) | SuSanA Secretariat | CC BY 2.0 |
| [drainase-genangan](https://commons.wikimedia.org/wiki/File:VOA_A_car_tries_to_drive_through_Jakarta%27s_flooded_streets.jpg) | VOA Indonesian Service | Domain publik |
| [penerangan-lampu](https://commons.wikimedia.org/wiki/File:Lampu_Penerangan_Jalan_Umum_Atau_LPJU_Dengan_Listrik_Solar_Sel_Dari_Panas_Matahari_Dengan_Lampu_LED.jpg) | SATELIT BM9 | CC BY-SA 4.0 |
| [sampah-liar](https://commons.wikimedia.org/wiki/File:Tempat_Pembuangan_Sampah_-_panoramio.jpg) | Muhammad Cordiaz | CC BY-SA 3.0 |
| [sampah-bak-penuh](https://commons.wikimedia.org/wiki/File:Tempat_Sampah_UPTD_PALS_Wil_Timur_DLHKP_Kab.Kebumen_Jateng_Indonesia.jpg) | DARMAS SB 9 | CC BY-SA 4.0 |
| [fasum-halte](https://commons.wikimedia.org/wiki/File:Damaged_Bus_Stop_Shelter_-_Montreal_(26358725406).jpg) | Coastal Elite from Halifax, Canada | CC BY-SA 2.0 |
| [fasum-rambu](https://commons.wikimedia.org/wiki/File:Road_sign_in_tree,_France.jpg) | Cjp24 | CC BY-SA 4.0 |
| [fasum-trotoar](https://commons.wikimedia.org/wiki/File:031_Sidewalk_environmental_damage_-_dangerous_sidewalk_with_concrete_paving_tiles,_Bytom,_Poland.jpg) | Marek Ślusarczyk (Tupungato) | CC BY 3.0 |

Hasil potongan dan kompresi foto berlisensi CC BY-SA dibagikan dengan lisensi yang sama.
