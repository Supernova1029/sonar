export const nf = new Intl.NumberFormat('id-ID')
const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })
const nfFixed1 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
// Untuk angka hari yang sedang berhitung naik: satu desimal tetap, agar lebarnya tidak melompat.
export const countDays = (d) => `${nfFixed1.format(d)} hari`
const rtf = new Intl.RelativeTimeFormat('id', { numeric: 'auto' })
const dtf = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function timeAgo(date) {
  const diff = (new Date(date).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return 'baru saja'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), 'month')
  return rtf.format(Math.round(diff / (86400 * 365)), 'year')
}

export function formatDate(date) {
  return dtf.format(new Date(date))
}

export function formatDays(days) {
  if (days == null || Number.isNaN(Number(days))) return '—'
  const d = Number(days)
  if (d < 1 / 24) return "< 1 jam"
  if (d < 1) return `${Math.round(d * 24)} jam`
  return `${nf1.format(d)} hari`
}

export function formatDistance(m) {
  const v = Number(m) || 0
  return v < 1000 ? `${Math.round(v)} m` : `${nf1.format(v / 1000)} km`
}

// Pesan galat yang bisa dipahami warga, bukan pesan teknis.
export function errorMessage(err) {
  const msg = err?.message || String(err || '')
  if (/anonymous sign-ins are disabled/i.test(msg))
    return 'Login anonim belum diaktifkan di Supabase (Authentication → Sign In / Providers).'
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg))
    return 'Tidak bisa terhubung ke server. Periksa koneksi internetmu lalu coba lagi.'
  if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.'
  if (/rate limit|too many requests/i.test(msg)) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
  if (/payload too large|maximum allowed size/i.test(msg)) return 'Ukuran foto terlalu besar.'
  return msg || 'Terjadi kesalahan. Coba lagi.'
}
