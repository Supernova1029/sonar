import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import L from 'leaflet'
import { MapContainer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet'
import { LoaderCircle, LocateFixed, Radar, Search } from 'lucide-react'
import { fetchFeed } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { prefersReducedMotion } from '../lib/motion.js'
import { BaseTiles, DEFAULT_CENTER, distanceMeters, meIcon, pinIcon, ZoneLegend } from '../lib/map.jsx'
import { CATEGORIES } from '../lib/categories.jsx'
import { StatusBadge } from '../lib/status.jsx'
import { timeAgo } from '../lib/format.js'
import { EmptyState, ErrorNote, SonarLoader, inputClass } from '../components/ui.jsx'
import { SimTag, ZoneBadge } from '../components/badges.jsx'
import ReportListItem from '../components/ReportListItem.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'
import HeatLayer, { HeatLegend } from '../components/HeatLayer.jsx'

const FILTERS = [
  { id: 'aktif', label: 'Belum selesai' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'semua', label: 'Semua' },
]

const SWEEP_MS = 1600

// Saat peta pertama terisi, satu gelombang sonar memancar dari tengah peta dengan kecepatan tetap.
// Setiap pin baru muncul ketika gelombang itu sampai di titiknya, seperti gema yang kembali.
function SonarSweep() {
  const map = useMap()
  useEffect(() => {
    if (prefersReducedMotion()) return
    const center = map.getCenter()
    const far = map.distance(center, map.containerPointToLatLng([0, 0])) || 1
    const pins = []
    map.eachLayer((layer) => {
      const el = layer instanceof L.Marker ? layer.getElement() : null
      if (!el) return
      const d = map.distance(center, layer.getLatLng())
      el.style.setProperty('--pd', `${Math.round(Math.min(1, d / far) * SWEEP_MS)}ms`)
      pins.push(el)
    })
    const ring = L.circle(center, {
      radius: 1,
      color: '#bfe6ff',
      weight: 2,
      fillColor: '#bfe6ff',
      interactive: false,
    }).addTo(map)
    const start = performance.now()
    let raf = 0
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - start) / SWEEP_MS))
      ring.setRadius(Math.max(1, p * far))
      ring.setStyle({ opacity: 0.85 * (1 - p * p), fillOpacity: 0.08 * (1 - p) })
      if (p < 1) raf = requestAnimationFrame(tick)
      else ring.remove()
    }
    raf = requestAnimationFrame(tick)
    // Sesudah sapuan, jeda dihapus supaya pin yang dipilih tidak menunggu lagi saat ikonnya berganti.
    const clear = setTimeout(() => pins.forEach((el) => el.style.removeProperty('--pd')), SWEEP_MS + 800)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(clear)
      ring.remove()
      pins.forEach((el) => el.style.removeProperty('--pd'))
    }
  }, [map])
  return null
}

function FlyTo({ report }) {
  const map = useMap()
  useEffect(() => {
    if (report) map.flyTo([report.lat, report.lng], Math.max(map.getZoom(), 17), { duration: 0.6 })
  }, [report, map])
  return null
}

// Sekali saat lokasi warga didapat: peta pindah ke sana.
function FlyToMe({ me }) {
  const map = useMap()
  useEffect(() => {
    if (me) map.flyTo([me.lat, me.lng], Math.max(map.getZoom(), 16), { duration: 0.6 })
  }, [me, map])
  return null
}

// Cocok bila setiap kata pencarian ada di kode, jenis, atau keterangan laporan.
function matches(r, words) {
  if (!words.length) return true
  const hay = `${r.code} ${r.code.replace(/^SNR-/, '')} ${r.category_label} ${r.description ?? ''}`.toLowerCase()
  return words.every((w) => hay.includes(w))
}

export default function MapPage() {
  const { data, error, loading, reload } = useAsync(fetchFeed, [])
  useRealtimeReports(() => reload(true))
  const [filter, setFilter] = useState('aktif')
  const [category, setCategory] = useState('semua')
  const [selectedId, setSelectedId] = useState(null)
  const [query, setQuery] = useState('')
  const [me, setMe] = useState(null) // lokasi warga, hanya bila diminta lewat tombol Terdekat
  const [near, setNear] = useState(false)
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState(null)
  const [layer, setLayer] = useState('pin') // pin | rawan

  const reports = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const rows = (data ?? []).filter(
      (r) =>
        (filter === 'semua' || (filter === 'aktif' ? r.status !== 'selesai' : r.status === 'selesai')) &&
        (category === 'semua' || r.category === category) &&
        matches(r, words),
    )
    if (near && me) {
      const d = new Map(rows.map((r) => [r.id, distanceMeters(me, r)]))
      rows.sort((a, b) => d.get(a.id) - d.get(b.id))
    } else if (filter === 'selesai') rows.sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at))
    return rows
  }, [data, filter, category, query, near, me])

  function toggleNear() {
    if (near) {
      setNear(false)
      return
    }
    if (me) {
      setNear(true)
      return
    }
    if (!('geolocation' in navigator)) {
      setGeoError('Browser ini tidak bisa membaca lokasi.')
      return
    }
    setLocating(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setNear(true)
      },
      () => {
        setLocating(false)
        setGeoError('Lokasimu tidak bisa dibaca. Izinkan akses lokasi di browser, lalu coba lagi.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  const selected = reports.find((r) => r.id === selectedId) ?? null
  const hasDemo = (data ?? []).some((r) => r.is_demo)

  return (
    <div className="flex flex-1 flex-col md:h-[calc(100dvh-3.5rem)] md:flex-none md:flex-row">
      <section className="relative h-[52dvh] shrink-0 md:order-2 md:h-auto md:flex-1" aria-label="Peta laporan">
        <MapContainer center={DEFAULT_CENTER} zoom={15} zoomControl={false} className="h-full w-full">
          <BaseTiles />
          <ZoomControl position="topright" />
          {layer === 'rawan' && <HeatLayer rows={reports} />}
          {layer === 'pin' &&
            reports.map((r) => (
              <Marker
                key={r.id}
                position={[r.lat, r.lng]}
                icon={pinIcon(r.depth_m, r.status, r.id === selectedId)}
                title={`${r.category_label} (${r.code})`}
                eventHandlers={{ click: () => setSelectedId(r.id) }}
              >
                <Popup>
                  <PopupCard report={r} />
                </Popup>
              </Marker>
            ))}
          {me && <Marker position={[me.lat, me.lng]} icon={meIcon} title="Lokasimu" zIndexOffset={2000} />}
          <FlyTo report={selected} />
          <FlyToMe me={me} />
          {/* Sesudah pin: efek ini berjalan setelah semua pin pertama sudah ada di peta */}
          {!loading && !error && <SonarSweep />}
        </MapContainer>
        <div
          className="rise-in absolute top-3 left-3 z-[1000] inline-flex rounded-md border border-line bg-deep-850/95 p-0.5"
          style={{ '--d': '600ms' }}
          role="group"
          aria-label="Tampilan peta"
        >
          {[
            ['pin', 'Pin laporan'],
            ['rawan', 'Zona rawan'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={layer === id}
              onClick={() => setLayer(id)}
              className={`h-8 rounded-[4px] px-3 text-[14px] font-semibold transition-colors ${
                layer === id ? 'bg-ink text-deep-900' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="rise-in absolute bottom-6 left-3 z-[1000]" style={{ '--d': '700ms' }}>
          {layer === 'rawan' ? <HeatLegend rows={reports} /> : <ZoneLegend />}
        </div>
      </section>

      <aside className="flex min-h-0 flex-col border-line bg-deep-900 md:order-1 md:w-[390px] md:border-r">
        <div className="space-y-3 border-b border-line p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h1 data-reveal="title" className="text-[28px] leading-tight font-bold">
              Laporan warga
            </h1>
            <span data-reveal="up" style={{ '--d': '150ms' }} className="text-[14px] text-ink-2">
              {reports.length} laporan, {near && me ? 'terdekat' : filter === 'selesai' ? 'terbaru' : 'terdalam'} di atas
            </span>
          </div>
          <div
            data-reveal="up"
            style={{ '--d': '220ms' }}
            className="inline-flex rounded-md border border-ink/25 p-0.5"
            role="group"
            aria-label="Filter status"
          >
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`h-8 rounded-[4px] px-3 text-[14px] font-semibold transition-colors ${
                  filter === f.id ? 'bg-ink text-deep-900' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label data-reveal="up" style={{ '--d': '290ms' }} className="block">
            <span className="sr-only">Kategori</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputClass} h-10 text-[15px]`}>
              <option value="semua">Semua kategori</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div data-reveal="up" style={{ '--d': '340ms' }} className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Cari laporan</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kode atau kata"
                className={`${inputClass} h-10 pl-9`}
              />
            </label>
            <button
              type="button"
              onClick={toggleNear}
              aria-pressed={near}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border px-3 text-[14px] font-semibold transition-colors ${
                near ? 'border-ink bg-ink text-deep-900' : 'border-ink/25 text-ink hover:border-ink/70'
              }`}
            >
              {locating ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="size-4" aria-hidden="true" />
              )}
              Terdekat
            </button>
          </div>
          {geoError && (
            <p className="text-[13px] text-danger" role="alert">
              {geoError}
            </p>
          )}
          {hasDemo && (
            <p className="flex items-center gap-2 text-[13px] text-ink-2">
              <SimTag /> Peta ini memuat data simulasi untuk demo.
            </p>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <SonarLoader label="Memindai laporan…" />
          ) : error ? (
            <div className="p-4">
              <ErrorNote error={error} onRetry={() => reload()} />
            </div>
          ) : reports.length === 0 ? (
            <EmptyState icon={Radar} title="Tidak ada laporan" text="Tidak ada laporan yang cocok dengan filter ini." />
          ) : (
            // Kunci mengikuti filter: setiap ganti filter, daftar baru naik bergantian lagi.
            <ul key={`${filter}|${category}|${near}`} data-reveal="list" className="divide-y divide-line">
              {reports.map((r) => (
                <li key={r.id}>
                  <ReportListItem
                    report={r}
                    active={r.id === selectedId}
                    onSelect={() => {
                      // Memilih laporan dari daftar selalu menampilkan pinnya, juga saat peta sedang di Zona rawan.
                      setSelectedId(r.id)
                      setLayer('pin')
                    }}
                    distance={me ? distanceMeters(me, r) : null}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}

function PopupCard({ report: r }) {
  return (
    <div className="w-56">
      <ReportPhoto path={r.thumb_path || r.photo_path} category={r.category} className="h-28 w-full rounded-md" />
      <p className="mt-2 text-[16px] font-semibold text-ink">{r.category_label}</p>
      <p className="text-[13px] text-ink-2">
        {r.code} · {timeAgo(r.created_at)}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {r.status === 'selesai' ? <StatusBadge status="selesai" /> : <ZoneBadge depth={r.depth_m} />}
        {r.status === 'diproses' && <StatusBadge status="diproses" />}
      </div>
      <Link
        to={`/laporan/${r.code}`}
        className="mt-3 flex h-9 items-center justify-center rounded-md bg-ink text-[14px] font-semibold text-deep-900! hover:bg-white"
      >
        Lihat detail &amp; riwayat
      </Link>
    </div>
  )
}
