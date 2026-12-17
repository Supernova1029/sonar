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

// Zona mengikuti lapisan laut sungguhan. Warnanya satu hue (biru) dari terang ke gelap.
export const ZONES = [
  {
    id: 'cahaya',
    name: 'Zona Cahaya',
    short: 'Cahaya',
    min: 0,
    max: 200,
    color: '#84b9f3',
    desc: 'Baru masuk, masih dekat permukaan.',
  },
  {
    id: 'senja',
    name: 'Zona Senja',
    short: 'Senja',
    min: 200,
    max: 1000,
    color: '#338ced',
    desc: 'Mulai tenggelam — perlu perhatian.',
  },
  {
    id: 'malam',
    name: 'Zona Tengah Malam',
    short: 'Tengah Malam',
    min: 1000,
    max: 4000,
    color: '#1b64be',
    desc: 'Lama dibiarkan atau banyak didukung — prioritas tinggi.',
  },
  {
    id: 'abisal',
    name: 'Zona Abisal',
    short: 'Abisal',
    min: 4000,
    max: Infinity,
    color: '#0e3d7e',
    desc: 'Terlalu lama tenggelam — sinyal paling keras.',
  },
]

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
