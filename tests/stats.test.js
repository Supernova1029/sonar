import { describe, expect, it } from 'vitest'
import { weeklyBacklog } from '../src/components/BacklogChart.jsx'
import { HEAT, heatCells } from '../src/lib/heat.js'

const DAY = 864e5
const now = Date.UTC(2026, 11, 21)
const at = (days) => new Date(now + days * DAY).toISOString()

describe('grafik tunggakan per minggu', () => {
  const rows = [
    { created_at: at(-20), resolved_at: null }, // A: masih terbuka
    { created_at: at(-10), resolved_at: at(-3) }, // B: selesai minggu ini
    { created_at: at(-2), resolved_at: null }, // C: baru
  ]
  const weeks = weeklyBacklog(rows, 3, now)

  it('laporan belum selesai di akhir tiap minggu', () => {
    expect(weeks.map((w) => w.open)).toEqual([1, 2, 2])
  })
  it('laporan masuk dan selesai pada tiap minggu', () => {
    expect(weeks.map((w) => w.masuk)).toEqual([1, 1, 1])
    expect(weeks.map((w) => w.selesai)).toEqual([0, 0, 1])
  })
  it('minggu terakhir berakhir hari ini, tiap minggu 7 hari', () => {
    expect(weeks.at(-1).end).toBe(now)
    expect(weeks.every((w) => w.end - w.start === 7 * DAY)).toBe(true)
  })
})

describe('zona rawan', () => {
  const rows = [
    { id: 1, lat: -7.0501, lng: 110.4301, depth_m: 6000, category_label: 'Jalan' },
    { id: 2, lat: -7.0502, lng: 110.4302, depth_m: 4000, category_label: 'Jalan' }, // petak yang sama dengan 1
    { id: 3, lat: -7.0601, lng: 110.4401, depth_m: 2400, category_label: 'Lampu' },
    { id: 4, lat: -7.0701, lng: 110.4501, depth_m: 7600, category_label: 'Sampah' },
    { id: 5, lat: -7.0801, lng: 110.4601, depth_m: 5000, category_label: 'Pohon' },
  ]
  const { bounds, cells } = heatCells(rows)
  const byId = (id) => cells.find((c) => c.items.some((r) => r.id === id))

  it('laporan yang berdekatan (±275 m) masuk satu petak', () => {
    expect(cells).toHaveLength(4)
    expect(byId(1)).toBe(byId(2))
    expect(byId(1).count).toBe(2)
    expect(byId(1).depth).toBe(10000)
  })
  it('batas kelas dibulatkan dari total terbesar', () => {
    expect(bounds).toEqual([2500, 5000, 7500])
  })
  it('warna menurut batas kelas (batasnya sendiri masuk kelas atas)', () => {
    expect(byId(1).step).toBe(3)
    expect(byId(4).step).toBe(3)
    expect(byId(5).step).toBe(2)
    expect(byId(3).step).toBe(0)
    expect(cells.every((c) => HEAT[c.step])).toBe(true)
  })
  it('kategori dominan hanya disebut bila berulang', () => {
    expect(byId(1).top).toEqual({ label: 'Jalan', n: 2 })
    expect(byId(3).top).toBeNull()
  })
  it('laporan dalam petak urut dari yang terdalam', () => {
    expect(byId(1).items.map((r) => r.id)).toEqual([1, 2])
  })
  it('data kecil tetap punya batas yang naik', () => {
    const b = heatCells([{ lat: 0, lng: 0, depth_m: 2, category_label: 'X' }]).bounds
    expect(b[0]).toBeLessThan(b[1])
    expect(b[1]).toBeLessThan(b[2])
  })
})
