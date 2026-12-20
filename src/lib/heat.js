// Zona rawan: peta dibagi petak ±275 m, tiap petak diwarnai menurut total kedalaman laporannya.
// Membantu dinas melihat wilayah yang paling lama tertinggal, bukan hanya laporan satu per satu.
// Ramp oranye satu hue (gelap → terang = rendah → tinggi); biru tetap khusus untuk kedalaman pin.
export const CELL = 0.0025 // derajat
export const HEAT = ['#8a3512', '#c2440f', '#f06a2a', '#ffa477']

export function heatCells(rows) {
  const cells = new Map()
  for (const r of rows) {
    const i = Math.floor(r.lat / CELL)
    const j = Math.floor(r.lng / CELL)
    const key = `${i}:${j}`
    const c = cells.get(key) ?? { key, i, j, depth: 0, count: 0, cats: new Map(), items: [] }
    c.depth += Number(r.depth_m) || 0
    c.count++
    c.items.push(r)
    c.cats.set(r.category_label, (c.cats.get(r.category_label) ?? 0) + 1)
    cells.set(key, c)
  }
  const list = [...cells.values()]
  const max = Math.max(1, ...list.map((c) => c.depth))
  // Batas kelas dibulatkan, lalu dipakai untuk mewarnai DAN untuk legenda, supaya keduanya selalu sama persis.
  const unit = max >= 4000 ? 100 : max >= 400 ? 10 : 1
  const bounds = [1, 2, 3].map((k) => Math.max(k, Math.round((max * k) / HEAT.length / unit) * unit))
  return {
    bounds,
    cells: list.map((c) => ({
      ...c,
      step: bounds.filter((b) => c.depth >= b).length,
      // Kategori dominan hanya disebut kalau memang ada yang berulang di petak itu.
      top: (([label, n]) => (n > 1 ? { label, n } : null))([...c.cats].sort((a, b) => b[1] - a[1])[0]),
      items: [...c.items].sort((a, b) => b.depth_m - a.depth_m),
    })),
  }
}
