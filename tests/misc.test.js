import { describe, expect, it } from 'vitest'
import { LIMITS, verdict } from '../src/lib/photo-check.js'
import { sentence } from '../src/components/Dictate.jsx'
import { distanceMeters } from '../src/lib/geo.js'

describe('saran kualitas foto', () => {
  const ok = { brightness: 120, sharpness: 500 }
  it('foto normal tidak diberi saran', () => expect(verdict(ok)).toBeNull())
  it('gelap, terang, buram', () => {
    expect(verdict({ ...ok, brightness: LIMITS.dark - 1 })).toBe('gelap')
    expect(verdict({ ...ok, brightness: LIMITS.bright + 1 })).toBe('terang')
    expect(verdict({ ...ok, sharpness: LIMITS.blur - 1 })).toBe('buram')
  })
  it('tepat di batas belum dianggap bermasalah', () => {
    expect(verdict({ brightness: LIMITS.dark, sharpness: LIMITS.blur })).toBeNull()
  })
  it('foto gelap disebut gelap, bukan buram', () => {
    expect(verdict({ brightness: 10, sharpness: 5 })).toBe('gelap')
  })
})

describe('dikte suara menjadi kalimat', () => {
  it('huruf besar di awal, titik di akhir, spasi dirapikan', () => {
    expect(sentence('  lubang   besar di depan warung ')).toBe('Lubang besar di depan warung.')
  })
  it('tanda baca akhir yang sudah ada dipertahankan', () => {
    expect(sentence('kapan diperbaiki?')).toBe('Kapan diperbaiki?')
  })
  it('kosong tetap kosong', () => expect(sentence('   ')).toBe(''))
})

describe('jarak (haversine)', () => {
  it('titik yang sama berjarak 0', () => {
    expect(distanceMeters({ lat: -7.05, lng: 110.43 }, { lat: -7.05, lng: 110.43 })).toBe(0)
  })
  it('satu derajat bujur di khatulistiwa ±111,2 km', () => {
    expect(distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111195, -1)
  })
  it('simetris', () => {
    const a = { lat: -7.0558, lng: 110.4385 }
    const b = { lat: -7.0521, lng: 110.4402 }
    expect(distanceMeters(a, b)).toBeCloseTo(distanceMeters(b, a), 9)
    expect(distanceMeters(a, b)).toBeGreaterThan(400)
    expect(distanceMeters(a, b)).toBeLessThan(460)
  })
})

describe('kredit foto data simulasi', async () => {
  const { seedCredit } = await import('../src/lib/seed-photos.js')
  const { readFileSync, existsSync } = await import('node:fs')
  const seed = readFileSync('supabase/seed.sql', 'utf8')
  const used = [...new Set([...seed.matchAll(/"((?:jalan|kabel|pohon|drainase|penerangan|sampah|fasum|bukti)-[a-z-]+)"/g)].map((m) => m[1]))]

  it('setiap foto yang dipakai seed.sql punya berkas dan kredit', () => {
    expect(used.length).toBeGreaterThan(15)
    for (const name of used) {
      expect(existsSync(`public/seed/${name}.webp`), name).toBe(true)
      expect(seedCredit(`/seed/${name}.webp`), name).not.toBeNull()
    }
  })
  it('foto bukan data simulasi tidak diberi kredit', () => {
    expect(seedCredit('abc/123.webp')).toBeNull()
    expect(seedCredit(null)).toBeNull()
  })
})
