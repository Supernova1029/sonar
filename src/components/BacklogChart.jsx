import { useEffect, useMemo, useRef, useState } from 'react'
import { nf } from '../lib/format.js'

// Tunggakan dari minggu ke minggu: berapa laporan yang belum selesai di akhir tiap minggu.
// Satu seri, satu warna netral (biru laut khusus untuk kedalaman). Rincian masuk/selesai ada di tooltip.
const SERIES = '#a9bccb'
const SURFACE = '#051423'
const GRID = '#18344c'
const WEEK = 7 * 864e5
const dayMonth = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })

export function weeklyBacklog(rows, weeks = 9, now = Date.now()) {
  const t = (d) => (d ? new Date(d).getTime() : null)
  return Array.from({ length: weeks }, (_, k) => {
    const end = now - (weeks - 1 - k) * WEEK
    const start = end - WEEK
    let open = 0
    let masuk = 0
    let selesai = 0
    for (const r of rows) {
      const c = t(r.created_at)
      const s = t(r.resolved_at)
      if (c <= end && (s == null || s > end)) open++
      if (c > start && c <= end) masuk++
      if (s != null && s > start && s <= end) selesai++
    }
    return { start, end, open, masuk, selesai }
  })
}

function niceMax(v) {
  if (v <= 5) return 5
  const step = v <= 20 ? 5 : v <= 50 ? 10 : v <= 100 ? 20 : 10 ** Math.floor(Math.log10(v))
  return Math.ceil(v / step) * step
}

function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

export default function BacklogChart({ points }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const H = 230
  const pad = { top: 18, right: 52, bottom: 30, left: 34 }
  const max = niceMax(Math.max(1, ...points.map((p) => p.open)))
  const ticks = [0, max / 2, max]
  const plotW = Math.max(10, width - pad.left - pad.right)
  const plotH = H - pad.top - pad.bottom
  const x = (i) => pad.left + (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2)
  const y = (v) => pad.top + plotH - (v / max) * plotH
  const path = useMemo(
    () => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.open).toFixed(1)}`).join(' '),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [points, width, max],
  )
  const area = `${path} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`
  const last = points.length - 1
  const every = width < 520 ? 2 : 1 // di layar sempit, label tanggal berselang satu

  function pick(clientX) {
    const box = ref.current.getBoundingClientRect()
    const px = clientX - box.left
    let best = 0
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i
    setHover(best)
  }

  const h = hover == null ? null : points[hover]
  const tipLeft = h ? Math.min(Math.max(x(hover) - 110, 0), Math.max(0, width - 220)) : 0

  return (
    <div ref={ref} className="relative mt-6">
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={`Laporan belum selesai per minggu, dari ${nf.format(points[0].open)} menjadi ${nf.format(points[last].open)}.`}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          // Di layar sentuh, jari yang diangkat juga memicu pointerleave: tooltip tetap tampil sampai titik lain diketuk.
          onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
          className="block touch-pan-y select-none"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={pad.left + plotW} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
              <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-2 text-[12px] tabular-nums">
                {nf.format(t)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % every === (last % every) ? (
              <text key={p.end} x={x(i)} y={H - 8} textAnchor="middle" className="fill-ink-2 text-[12px]">
                {i === last ? 'kini' : dayMonth.format(p.end)}
              </text>
            ) : null,
          )}
          <path d={area} fill={SERIES} opacity="0.12" />
          <path d={path} fill="none" stroke={SERIES} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {h && <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + plotH} stroke="#93a8b9" strokeWidth="1" />}
          {/* Titik akhir + nilainya, dan titik yang sedang ditunjuk */}
          <circle cx={x(last)} cy={y(points[last].open)} r="5" fill={SERIES} stroke={SURFACE} strokeWidth="2" />
          <text x={x(last) + 10} y={y(points[last].open) + 5} className="fill-ink font-display text-[17px] font-semibold tabular-nums">
            {nf.format(points[last].open)}
          </text>
          {h && hover !== last && <circle cx={x(hover)} cy={y(h.open)} r="5" fill={SERIES} stroke={SURFACE} strokeWidth="2" />}
          {/* Target fokus keyboard: satu per minggu, lebih lebar dari titiknya */}
          {points.map((p, i) => (
            <rect
              key={p.end}
              x={x(i) - plotW / (points.length - 1 || 1) / 2}
              y={pad.top}
              width={plotW / (points.length - 1 || 1)}
              height={plotH}
              fill="transparent"
              tabIndex={0}
              role="img"
              aria-label={`Minggu sampai ${dayMonth.format(p.end)}: ${p.open} belum selesai, ${p.masuk} masuk, ${p.selesai} selesai`}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="outline-none focus-visible:fill-ink/5"
            />
          ))}
        </svg>
      )}
      {h && (
        <div
          className="pointer-events-none absolute top-0 z-10 w-[220px] rounded-[4px] bg-ink px-3 py-2 text-[13px] text-deep-900 shadow-lg"
          style={{ left: tipLeft }}
          aria-hidden="true"
        >
          <p className="font-semibold">
            {dayMonth.format(h.start)} – {hover === last ? 'kini' : dayMonth.format(h.end)}
          </p>
          <p className="tabular-nums">
            <b>{nf.format(h.open)}</b> belum selesai di akhir minggu
          </p>
          <p className="tabular-nums">
            {nf.format(h.masuk)} masuk · {nf.format(h.selesai)} selesai
          </p>
        </div>
      )}
      <table className="sr-only">
        <caption>Laporan belum selesai, masuk, dan selesai per minggu</caption>
        <thead>
          <tr>
            <th>Minggu sampai</th>
            <th>Belum selesai</th>
            <th>Masuk</th>
            <th>Selesai</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.end}>
              <td>{dayMonth.format(p.end)}</td>
              <td>{p.open}</td>
              <td>{p.masuk}</td>
              <td>{p.selesai}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
