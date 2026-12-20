// Surat aduan untuk laporan yang sudah tenggelam ke zona dalam: warga membawanya ke saluran resmi
// (LAPOR!, surel instansi, atau dicetak dan diantar). Disusun di browser; nama warga tidak dikirim ke mana pun.
import { formatDepth, zoneIndex, zoneOf } from './depth.js'

const STATUS_TEXT = {
  diterima: 'Diterima, belum diproses',
  diproses: 'Sedang diproses',
  dibuka_kembali: 'Dibuka kembali oleh warga',
  selesai: 'Selesai',
}
// Bidang urusan tiap kategori, untuk alamat surat ("Pimpinan instansi yang membidangi …").
const BIDANG = {
  jalan: 'jalan dan jembatan',
  kabel: 'jaringan kabel dan tiang di ruang publik',
  pohon: 'pertamanan dan pohon peneduh',
  drainase: 'saluran air dan drainase',
  penerangan: 'penerangan jalan umum',
  sampah: 'kebersihan dan persampahan',
  fasum: 'sarana dan fasilitas umum',
}
const longDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const nf = new Intl.NumberFormat('id-ID')

// Surat aduan disarankan untuk laporan aktif yang sudah di Zona Tengah Malam atau lebih dalam DAN sudah dua pekan
// lebih belum selesai: laporan baru yang cepat dalam karena banyak dukungan masih diberi waktu untuk ditangani.
export const ESCALATE_DAYS = 14
export function needsEscalation(r) {
  return r.status !== 'selesai' && zoneIndex(r.depth_m) >= 2 && Number(r.days_open) >= ESCALATE_DAYS
}

export function mapLink(r) {
  const lat = Number(r.lat).toFixed(5)
  const lng = Number(r.lng).toFixed(5)
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`
}

export function buildLetter(r, { name = '', place = '', url, today = new Date() } = {}) {
  const days = Math.max(0, Math.floor(Number(r.days_open) || 0))
  const zone = zoneOf(r.depth_m)
  const who = name.trim()
  const people = 1 + (Number(r.support_count) || 0)
  const rows = [
    ['Jenis kerusakan', r.category_label],
    ['Kode laporan', r.code],
    ['Lokasi', `${place.trim() ? `${place.trim()}, ` : ''}titik ${Number(r.lat).toFixed(5)}, ${Number(r.lng).toFixed(5)}`],
    ['Peta', mapLink(r)],
    ['Tanggal dilaporkan', longDate.format(new Date(r.created_at))],
    ['Status saat ini', STATUS_TEXT[r.status] ?? r.status],
    ['Warga terdampak', `${nf.format(people)} orang (pelapor dan warga yang mendukung)`],
  ]
  if (r.description?.trim()) rows.push(['Keterangan', r.description.trim()])

  return [
    `Perihal: Pengaduan kerusakan fasilitas umum yang belum ditangani (${r.category_label})`,
    '',
    'Kepada Yth.',
    `Pimpinan instansi yang membidangi ${BIDANG[r.category] ?? 'fasilitas umum'}`,
    'di tempat',
    '',
    'Dengan hormat,',
    '',
    `Saya${who ? `, ${who},` : ''} warga yang terdampak, menyampaikan pengaduan atas kerusakan fasilitas umum berikut:`,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    `Sampai surat ini dibuat, kerusakan tersebut sudah ${nf.format(days)} hari belum selesai ditangani. ` +
      `Di aplikasi pelaporan warga Sonar, laporannya berada di ${zone.name} (kedalaman ${formatDepth(r.depth_m)}), ` +
      'artinya laporan ini sudah lama dibiarkan dan termasuk prioritas tertinggi untuk ditangani.',
    '',
    `Foto kerusakan dan riwayat penanganannya dapat dilihat di: ${url}`,
    '',
    'Mohon kerusakan tersebut dapat segera ditindaklanjuti. Atas perhatian Bapak/Ibu, saya ucapkan terima kasih.',
    '',
    longDate.format(today),
    'Hormat saya,',
    '',
    '',
    who || '(nama dan tanda tangan)',
  ].join('\n')
}

/** Cetak teks surat saja, memakai aturan cetak yang sama dengan poster (#cetak-poster di index.css). */
export function printLetter(text) {
  document.getElementById('cetak-poster')?.remove()
  const holder = document.createElement('div')
  holder.id = 'cetak-poster'
  const page = document.createElement('div')
  page.className = 'surat'
  page.textContent = text
  holder.appendChild(page)
  document.body.appendChild(holder)
  const root = document.documentElement
  root.classList.add('cetak-poster')
  const done = () => {
    root.classList.remove('cetak-poster')
    holder.remove()
    window.removeEventListener('afterprint', done)
  }
  window.addEventListener('afterprint', done)
  window.print()
}
