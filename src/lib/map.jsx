import L from 'leaflet'
import { TileLayer } from 'react-leaflet'
import { ZONES, zoneIndex, zoneOf, formatDepth } from './depth.js'

// Titik awal peta: Tembalang, Semarang.
export const DEFAULT_CENTER = [-7.0525, 110.4378]
export const SCAN_RADIUS = 100 // meter

export function BaseTiles() {
  return (
    <TileLayer
      url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
      subdomains="abcd"
      maxZoom={20}
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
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
  return (
    <div
      className={`rounded-xl bg-white/95 p-2.5 text-[11px] shadow-md ring-1 ring-line backdrop-blur ${className}`}
      aria-label="Legenda zona kedalaman"
    >
      <p className="mb-1.5 font-semibold text-ink">Kedalaman laporan</p>
      <ul className="space-y-1">
        {ZONES.map((z, i) => (
          <li key={z.id} className="flex items-center gap-2 text-ink-2">
            <span
              className="inline-block rounded-full ring-2 ring-white"
              style={{ background: z.color, width: PIN_SIZES[i] / 2 + 4, height: PIN_SIZES[i] / 2 + 4 }}
              aria-hidden="true"
            />
            <span className="font-medium text-ink">{z.short}</span>
            <span className="ml-auto pl-2 font-mono">{z.max === Infinity ? `≥ ${formatDepth(z.min)}` : `< ${formatDepth(z.max)}`}</span>
          </li>
        ))}
        <li className="flex items-center gap-2 text-ink-2">
          <span className="inline-block size-3 rounded-full border-2 border-st-good bg-white" aria-hidden="true" />
          <span className="font-medium text-ink">Selesai</span>
        </li>
      </ul>
    </div>
  )
}
