import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown } from 'lucide-react'
import { Popup, Rectangle } from 'react-leaflet'
import { formatDepth } from '../lib/depth.js'
import { nf } from '../lib/format.js'
import { CELL, HEAT, heatCells } from '../lib/heat.js'

// Lapisan Zona rawan di peta; perhitungan petaknya ada di lib/heat.js.

export default function HeatLayer({ rows }) {
  const { cells } = useMemo(() => heatCells(rows), [rows])
  return cells.map((c) => (
    <Rectangle
      key={c.key}
      bounds={[
        [c.i * CELL, c.j * CELL],
        [(c.i + 1) * CELL, (c.j + 1) * CELL],
      ]}
      pathOptions={{ color: '#051423', weight: 2, opacity: 0.9, fillColor: HEAT[c.step], fillOpacity: 0.78 }}
    >
      {/* Popup (bukan tooltip): terbuka dengan klik maupun ketukan, sama seperti pin laporan. */}
      <Popup>
        {/* div, bukan p: CSS Leaflet memberi margin besar pada p di dalam popup. */}
        <div className="w-56">
          <div className="text-[16px] font-semibold text-ink">{nf.format(c.count)} laporan di petak ini</div>
          <div className="mt-0.5 text-[13px] text-ink-2">
            Total kedalaman {formatDepth(c.depth)}
            {c.top && ` · ${nf.format(c.top.n)} di antaranya ${c.top.label.toLowerCase()}`}
          </div>
          <ul className="mt-2 border-t border-line">
            {c.items.slice(0, 3).map((r) => (
              <li key={r.id}>
                <Link
                  to={`/laporan/${r.code}`}
                  className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 text-[13px] text-ink! hover:underline"
                >
                  <span className="truncate">{r.category_label}</span>
                  <span className="shrink-0 font-display text-[14px] font-semibold tabular-nums">{formatDepth(r.depth_m)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {c.count > 3 && <div className="mt-1 text-[12px] text-ink-2">dan {nf.format(c.count - 3)} laporan lain</div>}
        </div>
      </Popup>
    </Rectangle>
  ))
}

export function HeatLegend({ rows, className = '' }) {
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 768px)').matches)
  const { bounds } = useMemo(() => heatCells(rows), [rows])
  const bound = (k) => formatDepth(bounds[k - 1])
  return (
    <div className={`rounded-md border border-line bg-deep-850/95 p-3 text-[13px] ${className}`} aria-label="Legenda zona rawan">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 text-[14px] font-semibold text-ink"
      >
        Zona rawan
        <ChevronDown className={`size-3.5 text-ink-2 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <>
          <p className="mt-1 max-w-48 text-ink-2">Total kedalaman laporan per petak ±275 m. Klik atau ketuk petak untuk rinciannya.</p>
          <ul className="mt-2 space-y-1.5">
            {[...HEAT].reverse().map((color, ri) => {
              const k = HEAT.length - 1 - ri
              return (
                <li key={color} className="flex items-center gap-2 text-ink-2">
                  <span className="inline-block size-3.5 rounded-[3px]" style={{ background: color }} aria-hidden="true" />
                  <span className="font-medium text-ink">{['Rendah', 'Sedang', 'Tinggi', 'Paling tinggi'][k]}</span>
                  <span className="ml-auto pl-3 tabular-nums">{k === 0 ? `< ${bound(1)}` : `≥ ${bound(k)}`}</span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
