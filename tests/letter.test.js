import { describe, expect, it } from 'vitest'
import { ESCALATE_DAYS, buildLetter, mapLink, needsEscalation } from '../src/lib/letter.js'

const report = {
  code: 'SNR-ABCDE',
  category: 'penerangan',
  category_label: 'Lampu jalan mati',
  status: 'diterima',
  lat: -7.0559123,
  lng: 110.4412345,
  depth_m: 5200,
  days_open: 21.6,
  support_count: 4,
  created_at: '2026-11-30T03:00:00Z',
  description: 'Tiga lampu mati, jalan gelap total.',
}
const url = 'https://contoh.id/laporan/SNR-ABCDE'
const today = new Date('2026-12-21T05:00:00Z')

describe('kapan surat aduan disarankan', () => {
  it('laporan aktif di zona dalam yang sudah dua pekan', () => {
    expect(needsEscalation(report)).toBe(true)
    expect(needsEscalation({ ...report, days_open: ESCALATE_DAYS })).toBe(true)
  })
  it('belum: laporan baru meski sudah dalam karena banyak dukungan', () => {
    expect(needsEscalation({ ...report, days_open: 4 })).toBe(false)
  })
  it('belum: laporan lama tapi masih dangkal', () => {
    expect(needsEscalation({ ...report, depth_m: 900 })).toBe(false)
  })
  it('tidak untuk laporan yang sudah selesai', () => {
    expect(needsEscalation({ ...report, status: 'selesai' })).toBe(false)
  })
})

describe('isi surat', () => {
  const text = buildLetter(report, { url, today })
  const lines = text.split('\n')

  it('perihal, alamat instansi sesuai kategori, dan salam', () => {
    expect(lines[0]).toBe('Perihal: Pengaduan kerusakan fasilitas umum yang belum ditangani (Lampu jalan mati)')
    expect(lines[3]).toBe('Pimpinan instansi yang membidangi penerangan jalan umum')
    expect(text).toContain('Dengan hormat,')
  })

  it('memuat data laporan', () => {
    expect(text).toContain('Kode laporan: SNR-ABCDE')
    expect(text).toContain('Lokasi: titik -7.05591, 110.44123')
    expect(text).toContain(`Peta: ${mapLink(report)}`)
    expect(text).toContain('Tanggal dilaporkan: 30 November 2026')
    expect(text).toContain('Status saat ini: Diterima, belum diproses')
    expect(text).toContain('Warga terdampak: 5 orang')
    expect(text).toContain('Keterangan: Tiga lampu mati, jalan gelap total.')
    expect(text).toContain('sudah 21 hari belum selesai ditangani')
    expect(text).toContain('Zona Abisal (kedalaman 5.200 m)')
    expect(text).toContain(url)
  })

  it('tanggal surat dan tempat tanda tangan', () => {
    expect(text).toContain('21 Desember 2026\nHormat saya,')
    expect(lines.at(-1)).toBe('(nama dan tanda tangan)')
  })

  it('nama dan patokan lokasi dari warga', () => {
    const t = buildLetter(report, { url, today, name: '  Budi Santoso ', place: 'depan Masjid Al-Ikhlas' })
    expect(t).toContain('Saya, Budi Santoso, warga yang terdampak')
    expect(t).toContain('Lokasi: depan Masjid Al-Ikhlas, titik -7.05591, 110.44123')
    expect(t.split('\n').at(-1)).toBe('Budi Santoso')
  })

  it('tanpa keterangan, baris keterangan tidak ditulis', () => {
    expect(buildLetter({ ...report, description: '  ' }, { url, today })).not.toContain('Keterangan:')
  })

  it('kategori yang tidak dikenal memakai alamat umum', () => {
    expect(buildLetter({ ...report, category: 'lainnya' }, { url, today }).split('\n')[3]).toBe(
      'Pimpinan instansi yang membidangi fasilitas umum',
    )
  })
})

it('tautan peta OpenStreetMap dengan 5 desimal', () => {
  expect(mapLink(report)).toBe('https://www.openstreetmap.org/?mlat=-7.05591&mlon=110.44123#map=18/-7.05591/110.44123')
})
