// Data terbuka: seluruh laporan publik bisa diunduh sebagai CSV (Sheets/Excel) atau GeoJSON (QGIS, geojson.io).
import { photoUrl } from './api.js'
import { zoneOf } from './depth.js'

const absolute = (u) => (!u ? '' : u.startsWith('/') ? `${window.location.origin}${u}` : u)

// Teks dari warga yang diawali = + - @ bisa dijalankan sebagai rumus oleh aplikasi spreadsheet.
const safeText = (s) => (s && /^[=+\-@\t\r]/.test(s) ? `'${s}` : (s ?? ''))

const COLUMNS = [
  ['kode', (r) => r.code],
  ['kategori', (r) => r.category],
  ['kategori_label', (r) => r.category_label],
  ['status', (r) => r.status],
  ['lintang', (r) => r.lat],
  ['bujur', (r) => r.lng],
  ['warga_terdampak', (r) => 1 + (r.support_count ?? 0)],
  ['dibuka_kembali', (r) => r.reopen_count ?? 0],
  ['kedalaman_m', (r) => Math.round(Number(r.depth_m) || 0)],
  ['zona', (r) => zoneOf(r.depth_m).short],
  ['hari_dibiarkan', (r) => Math.round((Number(r.days_open) || 0) * 10) / 10],
  ['dilaporkan', (r) => r.created_at],
  ['diproses', (r) => r.processed_at ?? ''],
  ['selesai', (r) => r.resolved_at ?? ''],
  ['keterangan', (r) => safeText(r.description)],
  ['foto', (r) => absolute(photoUrl(r.photo_path))],
  ['foto_bukti', (r) => absolute(photoUrl(r.proof_path))],
  ['tautan', (r) => `${window.location.origin}/laporan/${r.code}`],
  ['data_simulasi', (r) => (r.is_demo ? 'ya' : 'tidak')],
]

function cell(v) {
  const s = String(v ?? '')
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV (RFC 4180, UTF-8 dengan BOM agar Excel membaca huruf dengan benar). `ranked` menambah kolom urutan. */
export function toCsv(rows, { ranked = false } = {}) {
  const cols = ranked ? [['urutan', (_, i) => i + 1], ...COLUMNS] : COLUMNS
  const lines = [cols.map(([name]) => name).join(',')]
  rows.forEach((r, i) => lines.push(cols.map(([, get]) => cell(get(r, i))).join(',')))
  return new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })
}

/** GeoJSON FeatureCollection: satu titik per laporan, atribut sama dengan kolom CSV. */
export function toGeoJson(rows) {
  const props = COLUMNS.filter(([name]) => name !== 'lintang' && name !== 'bujur')
  const collection = {
    type: 'FeatureCollection',
    features: rows.map((r) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(r.lng), Number(r.lat)] },
      properties: Object.fromEntries(props.map(([name, get]) => [name, get(r)])),
    })),
  }
  return new Blob([JSON.stringify(collection)], { type: 'application/geo+json' })
}

/** Nama berkas bertanggal, misalnya sonar-laporan-2026-12-18.csv */
export function datedName(base, ext) {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${base}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.${ext}`
}
