import { useSyncExternalStore } from 'react'

// Kabar laporan untuk perangkat ini, tanpa akun:
// - laporan yang dipantau (selain yang dikirim/didukung dari perangkat ini),
// - status terakhir yang sudah diketahui tiap laporan, untuk mendeteksi perubahan,
// - daftar kabar: status diubah petugas, laporan dibuka kembali, dukungan bertambah.
// Semua tersimpan di localStorage, jadi tetap ada setelah browser ditutup dan ikut tersinkron antar-tab.

const KEY_WATCH = 'sonar-pantau'
const KEY_KNOWN = 'sonar-status-diketahui'
const KEY_NEWS = 'sonar-kabar'
const MAX_NEWS = 30
export const CODE_RE = /^SNR-[A-Z0-9]{5}$/

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* penyimpanan penuh atau diblokir: kabar hanya hidup selama tab terbuka */
  }
}

let watched = read(KEY_WATCH, [])
let news = read(KEY_NEWS, [])
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

// Perubahan dari tab lain di browser yang sama, mis. tab petugas yang baru mengubah status.
window.addEventListener('storage', (e) => {
  if (e.key === KEY_WATCH) watched = read(KEY_WATCH, [])
  else if (e.key === KEY_NEWS) news = read(KEY_NEWS, [])
  else return
  emit()
})

/* ---------- Laporan yang dipantau ---------- */

const getWatched = () => watched
export const useWatched = () => useSyncExternalStore(subscribe, getWatched)

export function setWatched(code, on) {
  const c = code.toUpperCase()
  if (on === watched.includes(c)) return
  watched = on ? [...watched, c] : watched.filter((x) => x !== c)
  write(KEY_WATCH, watched)
  emit()
}

// Kode dari perangkat lain (tautan atau QR). Mengembalikan jumlah kode yang benar-benar baru.
export function importWatched(codes) {
  const add = [...new Set(codes.map((c) => c.trim().toUpperCase()))].filter((c) => CODE_RE.test(c) && !watched.includes(c))
  if (add.length) {
    watched = [...watched, ...add]
    write(KEY_WATCH, watched)
    emit()
  }
  return add.length
}

/* ---------- Kabar ---------- */

const getNews = () => news
const getUnread = () => news.reduce((n, k) => n + (k.read ? 0 : 1), 0)
export const useNews = () => useSyncExternalStore(subscribe, getNews)
export const useUnread = () => useSyncExternalStore(subscribe, getUnread)
export { getNews }

export function markAllRead() {
  if (!news.some((k) => !k.read)) return
  news = news.map((k) => (k.read ? k : { ...k, read: true }))
  write(KEY_NEWS, news)
  emit()
}

// Perubahan berikutnya pada laporan ini tidak dijadikan kabar (karena dilakukan sendiri, mis. membuka kembali).
const quiet = new Set()
export const skipNext = (id) => quiet.add(id)

// Bandingkan laporan dengan keadaan terakhir yang diketahui. Laporan yang baru pertama terlihat dicatat diam-diam.
// relations: Map id → 'pelapor' | 'pendukung'. Dukungan baru hanya dikabarkan kepada pelapornya.
export function detect(rows, relations) {
  const known = read(KEY_KNOWN, {})
  const at = new Date().toISOString()
  const fresh = []
  for (const r of rows) {
    const was = known[r.id]
    const now = { s: r.status, r: r.reopen_count ?? 0, d: r.support_count ?? 0 }
    if (was && !quiet.has(r.id)) {
      const base = { report: r.id, code: r.code, label: r.category_label, at, read: false }
      if (now.r > was.r) fresh.push({ ...base, id: `${r.id}:buka:${now.r}`, kind: 'dibuka' })
      else if (now.s !== was.s) fresh.push({ ...base, id: `${r.id}:${now.s}:${now.r}`, kind: 'status', status: now.s })
      if (relations.get(r.id) === 'pelapor' && now.d > was.d)
        fresh.push({ ...base, id: `${r.id}:dukung:${now.d}`, kind: 'dukungan', added: now.d - was.d, total: 1 + now.d })
    }
    quiet.delete(r.id)
    known[r.id] = now
  }
  write(KEY_KNOWN, known)
  const ids = new Set(news.map((k) => k.id))
  const add = fresh.filter((k) => !ids.has(k.id))
  if (add.length) {
    news = [...add, ...news].slice(0, MAX_NEWS)
    write(KEY_NEWS, news)
    emit()
  }
}

export function newsText(k) {
  if (k.kind === 'dukungan') return `${k.added} warga baru mendukung laporanmu. Sekarang didukung ${k.total} warga.`
  if (k.kind === 'dibuka') return 'Dibuka kembali karena perbaikannya belum tuntas, dan masuk antrean petugas lagi.'
  if (k.status === 'diproses') return 'Sedang diproses petugas.'
  if (k.status === 'selesai') return 'Selesai ditangani. Lihat foto buktinya.'
  return 'Kembali ke antrean petugas.'
}
