import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { MapContainer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet'
import { Filter, Radar } from 'lucide-react'
import { fetchFeed } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { BaseTiles, DEFAULT_CENTER, pinIcon, ZoneLegend } from '../lib/map.jsx'
import { CATEGORIES } from '../lib/categories.jsx'
import { StatusBadge } from '../lib/status.jsx'
import { timeAgo } from '../lib/format.js'
import { EmptyState, ErrorNote, SonarLoader } from '../components/ui.jsx'
import { SimTag, ZoneBadge } from '../components/badges.jsx'
import ReportListItem from '../components/ReportListItem.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'

const FILTERS = [
  { id: 'aktif', label: 'Belum selesai' },
  { id: 'selesai', label: 'Selesai' },
  { id: 'semua', label: 'Semua' },
]

function FlyTo({ report }) {
  const map = useMap()
  useEffect(() => {
    if (report) map.flyTo([report.lat, report.lng], Math.max(map.getZoom(), 17), { duration: 0.6 })
  }, [report, map])
  return null
}

export default function MapPage() {
  const { data, error, loading, reload } = useAsync(fetchFeed, [])
  useRealtimeReports(() => reload(true))
  const [filter, setFilter] = useState('aktif')
  const [category, setCategory] = useState('semua')
  const [selectedId, setSelectedId] = useState(null)

  const reports = useMemo(() => {
    const rows = (data ?? []).filter(
      (r) =>
        (filter === 'semua' || (filter === 'aktif' ? r.status !== 'selesai' : r.status === 'selesai')) &&
        (category === 'semua' || r.category === category),
    )
    if (filter === 'selesai') rows.sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at))
    return rows
  }, [data, filter, category])

  const selected = reports.find((r) => r.id === selectedId) ?? null
  const hasDemo = (data ?? []).some((r) => r.is_demo)

  return (
    <div className="flex flex-1 flex-col md:h-[calc(100dvh-3.5rem)] md:flex-none md:flex-row">
      <section className="relative h-[52dvh] shrink-0 md:order-2 md:h-auto md:flex-1" aria-label="Peta laporan">
        <MapContainer center={DEFAULT_CENTER} zoom={15} zoomControl={false} className="h-full w-full">
          <BaseTiles />
          <ZoomControl position="topright" />
          {reports.map((r) => (
            <Marker
              key={r.id}
              position={[r.lat, r.lng]}
              icon={pinIcon(r.depth_m, r.status, r.id === selectedId)}
              eventHandlers={{ click: () => setSelectedId(r.id) }}
            >
              <Popup>
                <PopupCard report={r} />
              </Popup>
            </Marker>
          ))}
          <FlyTo report={selected} />
        </MapContainer>
        <ZoneLegend className="absolute bottom-6 left-3 z-[1000]" />
      </section>

      <aside className="flex min-h-0 flex-col border-line bg-white md:order-1 md:w-[390px] md:border-r">
        <div className="space-y-3 border-b border-line p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-lg font-bold">Laporan warga</h1>
            <span className="text-xs text-ink-2">{reports.length} laporan · urut terdalam</span>
          </div>
          <div className="flex gap-1.5" role="group" aria-label="Filter status">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors ${
                  filter === f.id ? 'bg-abyss-900 text-white ring-abyss-900' : 'bg-white text-ink-2 ring-line hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <Filter className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Kategori</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="flex-1 rounded-lg bg-foam px-2 py-1.5 text-sm text-ink ring-1 ring-line"
            >
              <option value="semua">Semua kategori</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          {hasDemo && (
            <p className="flex items-center gap-2 text-xs text-ink-2">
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
            <ul className="divide-y divide-line">
              {reports.map((r) => (
                <li key={r.id}>
                  <ReportListItem report={r} active={r.id === selectedId} onSelect={() => setSelectedId(r.id)} />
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
      <ReportPhoto path={r.thumb_path || r.photo_path} category={r.category} className="h-28 w-full rounded-lg" />
      <p className="mt-2 font-semibold text-ink">{r.category_label}</p>
      <p className="text-xs text-ink-2">
        {r.code} · {timeAgo(r.created_at)}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {r.status === 'selesai' ? <StatusBadge status="selesai" /> : <ZoneBadge depth={r.depth_m} />}
        {r.status === 'diproses' && <StatusBadge status="diproses" />}
      </div>
      <Link
        to={`/laporan/${r.code}`}
        className="mt-3 flex h-9 items-center justify-center rounded-lg bg-abyss-900 text-xs font-semibold text-white! hover:bg-abyss-800"
      >
        Lihat detail &amp; riwayat
      </Link>
    </div>
  )
}
