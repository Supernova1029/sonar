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
