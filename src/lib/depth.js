// Indikator kedalaman.
// Makin lama sebuah kerusakan dibiarkan dan makin banyak warga yang mendukung,
// makin dalam laporannya "tenggelam" — dan makin tinggi prioritasnya.
//
//   kedalaman = bobot kategori × (100 m × hari dibiarkan + 400 m × ln(1 + dukungan))
//
// Angka resmi dihitung di database (view public.report_feed). File ini hanya
// untuk tampilan: nama zona, warna, dan rincian "kenapa sedalam ini".

export const DAY_METERS = 100
export const SUPPORT_METERS = 400

// Zona mengikuti lapisan laut sungguhan. Warnanya satu hue (biru laut) dari terang ke gelap.
// `ink` = warna teks yang terbaca di atas warna zona itu.
export const ZONES = [
  {
    id: 'cahaya',
    name: 'Zona Cahaya',
    short: 'Cahaya',
    min: 0,
    max: 200,
    color: '#6fbbdc',
    ink: '#0b1820',
    desc: 'Baru masuk, masih dekat permukaan.',
  },
  {
    id: 'senja',
    name: 'Zona Senja',
    short: 'Senja',
    min: 200,
    max: 1000,
    color: '#2b8cc0',
    ink: '#0b1820',
    desc: 'Mulai tenggelam — perlu perhatian.',
  },
  {
    id: 'malam',
    name: 'Zona Tengah Malam',
    short: 'Tengah Malam',
    min: 1000,
    max: 4000,
    color: '#165a92',
    ink: '#ffffff',
    desc: 'Lama dibiarkan atau banyak didukung — prioritas tinggi.',
  },
  {
    id: 'abisal',
    name: 'Zona Abisal',
    short: 'Abisal',
    min: 4000,
    max: Infinity,
    color: '#0b2f5a',
    ink: '#ffffff',
    desc: 'Terlalu lama tenggelam — sinyal paling keras.',
  },
]

// Batas bawah gambar untuk Zona Abisal (zona terakhir tidak punya batas).
const ABYSS_FLOOR = 12000

// Posisi vertikal (0–1) di kolom air: empat zona sama tinggi, linier di dalam tiap zona.
export function depthPosition(depth) {
  const d = Math.max(0, Number(depth) || 0)
  const i = zoneIndex(d)
  const z = ZONES[i]
  const max = z.max === Infinity ? ABYSS_FLOOR : z.max
  const within = Math.min(0.94, Math.max(0.06, (d - z.min) / (max - z.min)))
  return (i + within) / ZONES.length
}

// Kebalikan depthPosition: posisi 0–1 di kolom air → kedalaman (untuk penunjuk kedalaman di kursor).
export function depthAt(fraction) {
  const f = Math.min(0.9999, Math.max(0, Number(fraction) || 0)) * ZONES.length
  const i = Math.floor(f)
  const z = ZONES[i]
  const max = z.max === Infinity ? ABYSS_FLOOR : z.max
  return z.min + (f - i) * (max - z.min)
}

// Kedalaman sebuah laporan bila dibiarkan `days` hari lagi tanpa penanganan.
export function depthAfter(report, days) {
  return Number(report.depth_m) + Number(report.weight ?? 1) * DAY_METERS * Math.max(0, days)
}

export function zoneOf(depth) {
  const d = Number(depth) || 0
  return ZONES.find((z) => d >= z.min && d < z.max) ?? ZONES[0]
}

export function zoneIndex(depth) {
  return ZONES.indexOf(zoneOf(depth))
}

export function depthBreakdown(report) {
  const weight = Number(report.weight ?? 1)
  const days = Math.max(0, Number(report.days_open ?? 0))
  const supports = Number(report.support_count ?? 0)
  return {
    weight,
    days,
    supports,
    fromDays: weight * DAY_METERS * days,
    fromSupports: weight * SUPPORT_METERS * Math.log(1 + supports),
  }
}

const nf = new Intl.NumberFormat('id-ID')

export function formatDepth(m) {
  return `${nf.format(Math.round(Number(m) || 0))} m`
}
