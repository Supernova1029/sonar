import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DAY_METERS,
  SUPPORT_METERS,
  depthAfter,
  depthAt,
  depthBreakdown,
  depthPosition,
  formatDepth,
  zoneIndex,
  zoneOf,
} from '../src/lib/depth.js'
import { CATEGORIES } from '../src/lib/categories.jsx'

const sql = readFileSync(new URL('../supabase/setup.sql', import.meta.url), 'utf8')

describe('zona kedalaman', () => {
  it.each([
    [0, 'cahaya'],
    [199.9, 'cahaya'],
    [200, 'senja'],
    [999, 'senja'],
    [1000, 'malam'],
    [3999, 'malam'],
    [4000, 'abisal'],
    [1e6, 'abisal'],
  ])('%s m masuk zona %s', (depth, id) => {
    expect(zoneOf(depth).id).toBe(id)
  })

  it('nilai kosong atau negatif dianggap di permukaan', () => {
    expect(zoneOf(null).id).toBe('cahaya')
    expect(zoneOf('bukan angka').id).toBe('cahaya')
    expect(zoneIndex(-50)).toBe(0)
  })
})

describe('rumus kedalaman', () => {
  it('sama dengan rumus di database (view report_feed)', () => {
    expect(sql).toContain(`${DAY_METERS} * extract(epoch from (coalesce(r.resolved_at, now()) - r.created_at)) / 86400.0`)
    expect(sql).toContain(`${SUPPORT_METERS} * ln(1 + r.support_count)`)
  })

  it('bobot kategori di aplikasi sama dengan di database', () => {
    for (const c of CATEGORIES) {
      const row = sql.match(new RegExp(`\\('${c.id}',\\s*'[^']*',\\s*([\\d.]+),`))
      expect(row, c.id).not.toBeNull()
      expect(Number(row[1]), c.id).toBe(c.weight)
    }
  })

  it('rincian: hari dibiarkan dan dukungan (logaritmik)', () => {
    const b = depthBreakdown({ weight: 1.2, days_open: 10, support_count: Math.E - 1 })
    expect(b.fromDays).toBeCloseTo(1200)
    expect(b.fromSupports).toBeCloseTo(480) // 1,2 × 400 × ln(e)
  })

  it('dukungan logaritmik: 100 dukungan tidak 100 kali lebih dalam dari 1 dukungan', () => {
    const one = depthBreakdown({ weight: 1, days_open: 0, support_count: 1 }).fromSupports
    const hundred = depthBreakdown({ weight: 1, days_open: 0, support_count: 100 }).fromSupports
    expect(hundred / one).toBeLessThan(7)
  })

  it('kalau dibiarkan, tenggelam 100 m × bobot per hari', () => {
    expect(depthAfter({ depth_m: 500, weight: 1.5 }, 2)).toBe(800)
    expect(depthAfter({ depth_m: 500, weight: 1.5 }, -3)).toBe(500)
  })
})

describe('posisi di kolom air', () => {
  it.each([500, 2500, 8000])('depthAt membalik depthPosition untuk %s m', (d) => {
    expect(depthAt(depthPosition(d))).toBeCloseTo(d, 6)
  })

  it('makin dalam, makin ke bawah', () => {
    const xs = [0, 150, 600, 2000, 5000, 11000].map(depthPosition)
    expect([...xs].sort((a, b) => a - b)).toEqual(xs)
  })
})

it('format kedalaman memakai pemisah ribuan Indonesia', () => {
  expect(formatDepth(10126.6)).toBe('10.127 m')
  expect(formatDepth(null)).toBe('0 m')
})
