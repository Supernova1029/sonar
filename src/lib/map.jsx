import L from 'leaflet'
import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { TileLayer, useMap } from 'react-leaflet'
import { ZONES, zoneIndex, zoneOf, formatDepth } from './depth.js'

// Titik awal peta: Tembalang, Semarang.
export const DEFAULT_CENTER = [-7.0525, 110.4378]
export const SCAN_RADIUS = 100 // meter

// Jarak dua titik di permukaan bumi (meter), rumus haversine.
export function distanceMeters(a, b) {
  const rad = (x) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

// Tile resmi OpenStreetMap: gratis tanpa API key (wajib mencantumkan atribusi).
// Warnanya diredam lewat CSS (.sonar-tiles) supaya pin kedalaman tetap menonjol.
export function BaseTiles() {
  const map = useMap()
  useEffect(() => {
    map.attributionControl?.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
  }, [map])
  return (
    <TileLayer
      url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      maxZoom={19}
      className="sonar-tiles"
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    />
  )
}

const PIN_SIZES = [16, 20, 24, 28]
const iconCache = new Map()

// Pin laporan: warna & ukuran mengikuti zona kedalaman. Zona Abisal berdenyut.
export function pinIcon(depth, status, selected = false) {
  const zone = zoneOf(depth)
  const done = status === 'selesai'
  const key = `${zone.id}|${done}|${selected}`
  if (iconCache.has(key)) return iconCache.get(key)
  const size = done ? 14 : PIN_SIZES[zoneIndex(depth)]
  const classes = ['sonar-pin']
  if (done) classes.push('sonar-pin--done')
  if (!done && zone.id === 'abisal') classes.push('sonar-pin--pulse')
  if (selected) classes.push('sonar-pin--selected')
  const icon = L.divIcon({
    html: `<span class="${classes.join(' ')}" style="--size:${size}px;--c:${zone.color}"></span>`,
    className: 'sonar-pin-wrap',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 2],
    tooltipAnchor: [0, -size / 2],
  })
  iconCache.set(key, icon)
  return icon
}

export const meIcon = L.divIcon({
  html: '<span class="sonar-pin sonar-pin--me" style="--size:22px"></span>',
  className: 'sonar-pin-wrap',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
})

export function ZoneLegend({ className = '' }) {
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  return (
    <div
      className={`rounded-md border border-line bg-deep-850/95 p-3 text-[13px] ${className}`}
      aria-label="Legenda zona kedalaman"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 text-[14px] font-semibold text-ink"
      >
        Kedalaman laporan
        <ChevronDown className={`size-3.5 text-ink-2 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5">
          {ZONES.map((z, i) => (
            <li key={z.id} className="flex items-center gap-2 text-ink-2">
              <span
                className="inline-block rounded-full ring-2 ring-white"
                style={{ background: z.color, width: PIN_SIZES[i] / 2 + 4, height: PIN_SIZES[i] / 2 + 4 }}
                aria-hidden="true"
              />
              <span className="font-medium text-ink">{z.short}</span>
              <span className="ml-auto pl-3 tabular-nums">{z.max === Infinity ? `≥ ${formatDepth(z.min)}` : `< ${formatDepth(z.max)}`}</span>
            </li>
          ))}
          <li className="flex items-center gap-2 text-ink-2">
            <span className="inline-block size-3 rounded-full border-2 border-st-good bg-white" aria-hidden="true" />
            <span className="font-medium text-ink">Selesai</span>
          </li>
        </ul>
      )}
    </div>
  )
}
