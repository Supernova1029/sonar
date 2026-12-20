import { beforeAll, describe, expect, it, vi } from 'vitest'

let toCsv, toGeoJson
beforeAll(async () => {
  vi.stubGlobal('window', { location: { origin: 'https://contoh.id' } })
  ;({ toCsv, toGeoJson } = await import('../src/lib/opendata.js'))
})

const rows = [
  {
    code: 'SNR-AAAAA',
    category: 'jalan',
    category_label: 'Jalan rusak / berlubang',
    status: 'diterima',
    lat: -7.05,
    lng: 110.43,
    support_count: 2,
    reopen_count: 0,
    depth_m: 4321.4,
    days_open: 12.345,
    created_at: '2026-12-01T00:00:00Z',
    description: 'Lubang besar, dalam "sekali"\nhati-hati',
    photo_path: '/seed/jalan.webp',
    proof_path: null,
    is_demo: true,
  },
  {
    code: 'SNR-BBBBB',
    category: 'sampah',
    category_label: 'Sampah menumpuk',
    status: 'selesai',
    lat: -7.06,
    lng: 110.44,
    support_count: 0,
    depth_m: 120,
    days_open: 3,
    created_at: '2026-12-02T00:00:00Z',
    resolved_at: '2026-12-05T00:00:00Z',
    description: '=HYPERLINK("http://jahat")',
    photo_path: null,
    is_demo: false,
  },
]

// Pemecah CSV sederhana (RFC 4180) untuk memeriksa hasil.
function parse(text) {
  const out = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') out.at(-1).push(cell), (cell = '')
    else if (ch === '\r' && text[i + 1] === '\n') out.at(-1).push(cell), (cell = ''), out.push([]), i++
    else cell += ch
  }
  return out.filter((r) => r.length > 1)
}

describe('CSV', () => {
  it('diawali BOM agar Excel membaca huruf dengan benar', async () => {
    const bytes = new Uint8Array(await toCsv(rows).arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  })

  it('19 kolom, satu baris per laporan, teks berkoma/berkutip/berbaris baru tetap utuh', async () => {
    const [head, a, b] = parse(await toCsv(rows).text())
    expect(head).toHaveLength(19)
    expect(a).toHaveLength(19)
    const get = (row, name) => row[head.indexOf(name)]
    expect(get(a, 'keterangan')).toBe(rows[0].description)
    expect(get(a, 'warga_terdampak')).toBe('3')
    expect(get(a, 'kedalaman_m')).toBe('4321')
    expect(get(a, 'zona')).toBe('Abisal')
    expect(get(a, 'hari_dibiarkan')).toBe('12.3')
    expect(get(a, 'foto')).toBe('https://contoh.id/seed/jalan.webp')
    expect(get(a, 'tautan')).toBe('https://contoh.id/laporan/SNR-AAAAA')
    expect(get(a, 'data_simulasi')).toBe('ya')
    expect(get(b, 'selesai')).toBe('2026-12-05T00:00:00Z')
    expect(get(b, 'foto')).toBe('')
  })

  it('teks yang bisa dijalankan sebagai rumus diberi tanda kutip tunggal', async () => {
    const [head, , b] = parse(await toCsv(rows).text())
    expect(b[head.indexOf('keterangan')]).toBe(`'=HYPERLINK("http://jahat")`)
  })

  it('versi antrean petugas menambah kolom urutan di depan', async () => {
    const [head, a, b] = parse(await toCsv(rows, { ranked: true }).text())
    expect(head[0]).toBe('urutan')
    expect([a[0], b[0]]).toEqual(['1', '2'])
  })
})

describe('GeoJSON', () => {
  it('titik [bujur, lintang] dan atribut tanpa kolom koordinat', async () => {
    const geo = JSON.parse(await toGeoJson(rows).text())
    expect(geo.type).toBe('FeatureCollection')
    expect(geo.features).toHaveLength(2)
    expect(geo.features[0].geometry).toEqual({ type: 'Point', coordinates: [110.43, -7.05] })
    expect(Object.keys(geo.features[0].properties)).toHaveLength(17)
    expect(geo.features[0].properties).not.toHaveProperty('lintang')
    expect(geo.features[1].properties.kode).toBe('SNR-BBBBB')
  })
})
