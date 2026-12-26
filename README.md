# Sonar

Aplikasi web untuk melaporkan fasilitas umum yang rusak: jalan berlubang, lampu jalan mati, got mampet, dan
sejenisnya. Dibuat untuk Web Application Competition Techcomfest 2027 (sub-tema Smart Governance & Public Service).

Demo: https://sonar-murex-three.vercel.app

Akun petugas untuk mencoba halaman petugas: `petugas@sonar.test` / `SonarDemo2027!`

Laporan yang ada di peta adalah data simulasi di sekitar Tembalang, Semarang, supaya aplikasinya tidak kosong
saat dicoba.

![Beranda Sonar](docs/layar/beranda.webp)

## Latar belakang

Ada tiga hal yang sering terjadi dengan aduan kerusakan fasilitas umum:

- pelapor tidak tahu laporannya sampai mana,
- satu kerusakan dilaporkan berkali-kali oleh orang berbeda,
- laporan lama tertimbun laporan baru lalu terlupakan.

Sonar mencoba menjawab ketiganya. Sebelum laporan dikirim, aplikasi mengecek apakah sudah ada laporan serupa dalam
radius 100 m. Kalau ada, warga cukup menekan "Dukung" pada laporan itu. Setiap laporan juga punya "kedalaman" yang
terus bertambah selama belum ditangani, dan antrean petugas diurutkan dari laporan yang paling dalam. Jadi laporan
yang lama dibiarkan justru naik ke atas antrean, bukan tenggelam.

## Yang bisa dilakukan

Warga:

- melapor dengan foto, kategori, dan titik di peta, tanpa perlu membuat akun
- mendapat saran kategori dari foto (AI yang berjalan di browser), plus peringatan kalau foto terlalu gelap atau buram
- mengisi keterangan dengan suara
- mendukung laporan yang sudah ada, atau membuka kembali laporan yang ditandai selesai padahal belum beres
- memantau status laporan (Diterima, Diproses, Selesai) lewat kode lacak, dan dapat pemberitahuan saat statusnya berubah
- memindahkan daftar laporannya ke HP lain lewat QR
- membagikan laporan ke WhatsApp, atau mencetak poster QR untuk ditempel di lokasi

Peta dan statistik:

- mencari laporan, mengurutkan dari yang terdekat, dan melihat lapisan zona rawan
- halaman Pantau berisi rata-rata waktu penanganan, grafik laporan yang belum selesai per minggu, dan data per kategori
- semua laporan bisa diunduh sebagai CSV atau GeoJSON

Petugas:

- antrean laporan, diurutkan dari yang paling dalam
- mengubah status; status Selesai hanya bisa disimpan bersama foto bukti perbaikan
- mengunduh antrean sebagai CSV

| Saran kategori dari foto | Halaman laporan |
| :---: | :---: |
| <img src="docs/layar/tebak-foto.webp" width="300" alt="Saran kategori dari foto"> | <img src="docs/layar/detail.webp" width="300" alt="Halaman detail laporan"> |

<sub>Foto contoh jalan berlubang: Mallikarjunasj, Wikimedia Commons, CC0.</sub>

## Cara menghitung kedalaman

```
kedalaman = bobot kategori × (100 m × hari belum ditangani + 400 m × ln(1 + jumlah dukungan))
```

Setiap hari laporan bertambah dalam 100 m. Dukungan dihitung dengan logaritma supaya laporan dari daerah yang sepi
tidak kalah jauh dari laporan yang ramai dibagikan. Kategori yang berbahaya (jalan, kabel, pohon tumbang) diberi
bobot 1,5; saluran air, lampu, dan sampah 1,2; sisanya 1,0. Nilainya dihitung di database saat data dibaca (view
`report_feed`), jadi tidak perlu cron.

Zona kedalaman: Cahaya (< 200 m), Senja (< 1.000 m), Tengah Malam (< 4.000 m), Abisal (≥ 4.000 m).

## Saran kategori dari foto

Model yang dipakai adalah MobileCLIP-S0, dijalankan dengan ONNX Runtime Web di dalam Web Worker. Model diunduh
sekali (sekitar 23 MB) lalu disimpan di cache browser. Foto diubah menjadi vektor, lalu dibandingkan dengan vektor
deskripsi tiap kategori yang sudah dihitung sebelumnya (`scripts/ai-teks.mjs`). Kalau yakin di atas 60%, kategori
langsung dipilih. Kalau tidak, aplikasi hanya memberi dua saran. Foto tidak dikirim ke server mana pun sampai
laporan benar-benar dikirim.

Saya memakai versi fp16. Versi int8 sempat dicoba, tetapi hasilnya kacau untuk model ini.

## Teknologi

- React 19, Vite, Tailwind CSS 4, React Router
- Leaflet dengan peta OpenStreetMap
- Supabase: PostgreSQL + PostGIS (pencarian radius dengan `ST_DWithin`), Auth, Storage, Realtime
- ONNX Runtime Web + MobileCLIP-S0 (model dari Apple, versi ONNX `Xenova/mobileclip_s0`, lisensi Apple ML Research)
- Hosting di Vercel

## Keamanan dan privasi

- Row Level Security aktif di semua tabel. Penulisan data hanya lewat fungsi database (`create_report`,
  `support_report`, `update_status`, `reopen_report`) yang mengecek sesi dan hak akses.
- Ada batas 5 laporan per 10 menit, dan lokasi laporan harus berada di Indonesia.
- Satu perangkat hanya bisa mendukung satu laporan sekali.
- Identitas pelapor disimpan di tabel terpisah dan tidak ikut dibaca publik, termasuk di data yang bisa diunduh.
- Foto dikompres ulang di browser, sehingga data EXIF (termasuk lokasi GPS) ikut terhapus.
- Lokasi pengguna untuk fitur "Terdekat" hanya dipakai di browser dan tidak dikirim ke server.

## Menjalankan di komputer sendiri

1. Buat project di [Supabase](https://supabase.com), lalu aktifkan Authentication → Sign In / Providers →
   Allow anonymous sign-ins.
2. Buat user petugas di Authentication → Users → Add user (`petugas@sonar.test`, centang Auto Confirm).
3. Jalankan `supabase/setup.sql`, lalu `supabase/seed.sql` di SQL Editor.
4. Salin `.env.example` menjadi `.env.local`, lalu isi URL dan anon key Supabase.
5. Jalankan:

```bash
npm install
npm run dev
```

Uji otomatis (`npm test`) memeriksa rumus kedalaman (termasuk kecocokannya dengan rumus di database), surat
aduan, data terbuka CSV/GeoJSON, grafik tunggakan, zona rawan, dan saran foto. `npm run lint` memeriksa kode dengan
ESLint. Keduanya juga dijalankan GitHub Actions di setiap push.

## Kredit foto

Foto di laporan simulasi diambil dari Wikimedia Commons, jadi bukan foto lokasi asli di Tembalang. Fotonya saya
potong ke 4:3 dan simpan sebagai WebP di `public/seed/`. Berkas `bukti-*` dipakai sebagai foto sesudah perbaikan
untuk laporan simulasi yang selesai. Kreditnya juga tampil di halaman detail laporan.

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
| [bukti-jalan](https://commons.wikimedia.org/wiki/File:Road_resurfacing_05.jpg) | Bidgee | CC BY-SA 3.0 |
| [bukti-drainase](https://commons.wikimedia.org/wiki/File:Well_channeled_and_managed_drainage.jpg) | Yemi festus | CC BY-SA 4.0 |
| [bukti-sampah](https://commons.wikimedia.org/wiki/File:All_in_a_row_-_1.jpg) | Alan Stanton | CC BY-SA 2.0 |
| [bukti-fasum](https://commons.wikimedia.org/wiki/File:Halte_Bus_Trans_Kebumen_Di_Kab.Kebumen_Jateng_Indonesia.jpg) | SATELIT BM9 | CC BY-SA 4.0 |
| [bukti-kabel](https://commons.wikimedia.org/wiki/File:Powerlines_at_the_crossroads.jpg) | W.carter | CC0 |

Hasil potongan dan kompresi foto berlisensi CC BY-SA dibagikan dengan lisensi yang sama.

## Lisensi

Kode Sonar berlisensi MIT, lihat [LICENSE](LICENSE). Lisensi itu tidak mencakup foto di `public/seed/`,
yang mengikuti lisensi di tabel kredit foto, dan model MobileCLIP-S0, yang mengikuti lisensi Apple.
