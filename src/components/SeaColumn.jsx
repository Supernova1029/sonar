import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ChevronsDown, Pause, Play } from 'lucide-react'
import { ZONES, depthAfter, depthAt, depthPosition, formatDepth, zoneIndex } from '../lib/depth.js'
import { formatDays, nf } from '../lib/format.js'
import { useMediaQuery } from '../lib/hooks.js'
import { hashOf, prefersReducedMotion, useInView } from '../lib/motion.js'

const AHEAD_MAX = 30 // hari ke depan pada penggeser "kalau dibiarkan"
const DAYS_PER_SECOND = 7.5 // kecepatan tombol putar (30 hari dalam 4 detik)
const BOB = [3, 2.2, 1.4, 0.8] // makin dalam, makin tenang ayunannya
const SINK_DONE_MS = 2900
// Gulir = waktu berjalan. Selama air tertahan di layar, gulir sejauh TRAVEL × tinggi layar
// memajukan hari dari 0 sampai AHEAD_MAX (di antara titik SCRUB, supaya awal & akhirnya sempat terlihat).
const NAV_H = 57 // navbar atas: h-14 + garis 1 px
const TAB_H = 64 // bilah navigasi bawah di HP
const TRAVEL = 1.1
const SCRUB = [0.05, 0.88]

// Sumbu datar = umur laporan: kiri = paling lama dibiarkan, kanan = hari ini. Hasil dalam %.
function positionOf(r, gutter, maxDays, ahead = 0) {
  const age = Math.min(1, (Number(r.days_open) || 0) / maxDays)
  return { x: gutter + 2 + (1 - age) * (96 - gutter - 2), y: depthPosition(depthAfter(r, ahead)) * 100 }
}

// Ukuran pelampung mengikuti jumlah warga (akar, agar yang viral tidak menutupi yang lain).
const dotSize = (r, narrow) => {
  const k = Math.sqrt(1 + (Number(r.support_count) || 0))
  return Math.round(narrow ? 7 + k * 2.2 : 10 + k * 3.2)
}
const shortLabel = (label) => String(label ?? '').split(' / ')[0]
const zoneRange = (z) => (z.max === Infinity ? `lebih dari ${nf.format(z.min)} m` : `${nf.format(z.min)}–${nf.format(z.max)} m`)

const boxesHit = (a, b, pad = 0) => a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad
function circleHitsBox(c, b, pad = 0) {
  const nx = Math.min(Math.max(c.x, b.x0), b.x1)
  const ny = Math.min(Math.max(c.y, b.y0), b.y1)
  return Math.hypot(c.x - nx, c.y - ny) < c.r + pad
}

// Penampang laut: setiap laporan yang belum ditangani adalah pelampung yang tenggelam
// sesuai kedalamannya, jadi yang paling lama dibiarkan terlihat paling dalam.
export default function SeaColumn({ reports, loading }) {
  const narrow = useMediaQuery('(max-width: 639px)')
  const gutter = narrow ? 29 : 17 // % lebar kiri untuk nama zona
  const [hover, setHover] = useState(null)
  const areaRef = useRef(null)
  const waterRef = useRef(null)
  const [area, setArea] = useState(null)
  const noteRefs = useRef({})
  const [noteSizes, setNoteSizes] = useState({})
  const [probe, setProbe] = useState(null)
  const [ahead, setAhead] = useState(0)
  const [playing, setPlaying] = useState(false)
  const playFrom = useRef(0)
  // surface → sinking → live: pelampung muncul di permukaan lalu tenggelam ke kedalamannya.
  const [phase, setPhase] = useState('surface')
  const [rootRef, inView] = useInView({ threshold: 0.15 })
  const trackRef = useRef(null)
  const pinRef = useRef(null)
  const setPinNode = useCallback(
    (el) => {
      pinRef.current = el
      rootRef(el)
    },
    [rootRef],
  )
  const [pin, setPin] = useState(null) // { top, travel, h } saat air ditahan di layar
  const days = Math.round(ahead)

  const { active, doneCount, maxDays, notes } = useMemo(() => {
    const all = reports ?? []
    const open = all.filter((r) => r.status !== 'selesai')
    const asc = [...open].sort((a, b) => a.depth_m - b.depth_m) // yang terdalam digambar paling atas
    const deepest = asc[asc.length - 1]
    const newest = [...open].sort((a, b) => a.days_open - b.days_open)[0]
    const notes = []
    if (deepest) {
      notes.push({
        key: 'dalam',
        report: deepest,
        title: `Paling dalam · ${formatDepth(deepest.depth_m)}`,
        body: `${shortLabel(deepest.category_label)}, dibiarkan ${formatDays(deepest.days_open)}, ${1 + deepest.support_count} warga`,
      })
    }
    if (newest && newest.id !== deepest?.id) {
      notes.push({
        key: 'baru',
        report: newest,
        title: `Baru masuk · ${formatDepth(newest.depth_m)}`,
        body: `${shortLabel(newest.category_label)}, masuk ${formatDays(newest.days_open)} lalu`,
      })
    }
    return {
      active: asc,
      doneCount: all.length - open.length,
      maxDays: Math.max(7, ...open.map((r) => Number(r.days_open) || 0)),
      notes,
    }
  }, [reports])

  useEffect(() => {
    if (phase !== 'surface' || !inView || loading || !active.length) return
    if (prefersReducedMotion()) {
      setPhase('live')
      return
    }
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setPhase('sinking'))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [phase, inView, loading, active.length])

  useEffect(() => {
    if (phase !== 'sinking') return
    const t = setTimeout(() => setPhase('live'), SINK_DONE_MS)
    return () => clearTimeout(t)
  }, [phase])

  // Tombol putar: hari berjalan sendiri, semua pelampung ikut tenggelam.
  useEffect(() => {
    if (!playing) return
    if (prefersReducedMotion()) {
      setAhead(AHEAD_MAX)
      setPlaying(false)
      return
    }
    const from = playFrom.current
    let raf = 0
    let t0 = null
    const tick = (now) => {
      if (t0 == null) t0 = now
      const v = Math.min(AHEAD_MAX, from + ((now - t0) / 1000) * DAYS_PER_SECOND)
      setAhead(Math.round(v))
      if (v < AHEAD_MAX) raf = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  function togglePlay() {
    if (playing) {
      setPlaying(false)
      return
    }
    playFrom.current = ahead >= AHEAD_MAX ? 0 : ahead
    setPlaying(true)
  }

  // Air hanya ditahan di layar kalau muat seluruhnya, dan tidak untuk pengguna yang memilih "kurangi gerakan".
  useLayoutEffect(() => {
    const el = pinRef.current
    if (!el || prefersReducedMotion()) return
    let last = null
    const touch = window.matchMedia('(pointer: coarse)').matches
    const fit = () => {
      const w = window.innerWidth
      const vh = window.innerHeight
      const h = el.offsetHeight
      // Di HP, bilah alamat yang muncul/hilang saat menggulir mengubah tinggi layar sedikit: abaikan.
      if (last && last.w === w && last.h === h && (last.vh === vh || (touch && Math.abs(last.vh - vh) < 150))) return
      last = { w, vh, h }
      const room = vh - NAV_H - (w < 768 ? TAB_H : 0)
      if (h > room) {
        setPin(null)
        return
      }
      setPin({ top: NAV_H + Math.round((room - h) / 2), travel: Math.round(vh * TRAVEL), h })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])

  useEffect(() => {
    if (!pin) return
    let raf = 0
    const update = () => {
      raf = 0
      const el = trackRef.current
      if (!el) return
      const p = Math.min(1, Math.max(0, (pin.top - el.getBoundingClientRect().top) / pin.travel))
      const t = Math.min(1, Math.max(0, (p - SCRUB[0]) / (SCRUB[1] - SCRUB[0])))
      setAhead(Math.round(t * AHEAD_MAX * 10) / 10)
    }
    const onScroll = () => {
      setPlaying(false)
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [pin])

  // Ukuran area air (px), untuk menaruh keterangan di tempat yang tidak menutupi pelampung lain.
  useLayoutEffect(() => {
    const el = areaRef.current
    if (!el) return
    const measure = () =>
      setArea((a) => (a && a.w === el.clientWidth && a.h === el.clientHeight ? a : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const measure = () => {
      const next = {}
      for (const n of notes) {
        const el = noteRefs.current[n.key]
        if (el) next[n.key] = { w: el.offsetWidth, h: el.offsetHeight }
      }
      setNoteSizes((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    measure()
    document.fonts?.ready.then(measure)
  }, [notes, narrow, loading])

  const placements = useMemo(() => {
    if (!area) return {}
    const band = area.h / ZONES.length
    const dots = active.map((r) => {
      const p = positionOf(r, gutter, maxDays)
      return { id: r.id, x: (p.x / 100) * area.w, y: (p.y / 100) * area.h, r: dotSize(r, narrow) / 2 + 2 }
    })
    const zoneLabels = ZONES.map((_, i) => ({ x0: 0, y0: i * band, x1: narrow ? 125 : 180, y1: i * band + (narrow ? 50 : 62) }))
    const taken = []
    const out = {}
    for (const n of notes) {
      const s = noteSizes[n.key]
      const d = dots.find((o) => o.id === n.report.id)
      if (!s || !d) continue
      const g = 6
      const candidates = [
        ['e', d.x + d.r + g, d.y - s.h / 2],
        ['w', d.x - d.r - g - s.w, d.y - s.h / 2],
        ['e', d.x + d.r + g, d.y + d.r - s.h],
        ['e', d.x + d.r + g, d.y - d.r],
        ['w', d.x - d.r - g - s.w, d.y + d.r - s.h],
        ['w', d.x - d.r - g - s.w, d.y - d.r],
        ['ne', d.x + d.r * 0.4, d.y - d.r - g - s.h],
        ['se', d.x + d.r * 0.4, d.y + d.r + g],
        ['nw', d.x - d.r * 0.4 - s.w, d.y - d.r - g - s.h],
        ['sw', d.x - d.r * 0.4 - s.w, d.y + d.r + g],
      ]
      let best = null
      candidates.forEach(([side, x, y], i) => {
        const b = { x0: x, y0: y, x1: x + s.w, y1: y + s.h }
        let cost = i
        cost += 30 * (Math.max(0, 4 - b.x0) + Math.max(0, b.x1 - area.w + 4) + Math.max(0, 4 - b.y0) + Math.max(0, b.y1 - area.h + 4))
        for (const o of dots) if (o.id !== d.id && circleHitsBox(o, b, 2)) cost += 12
        for (const l of zoneLabels) if (boxesHit(l, b, 4)) cost += 60
        // Warna teks berganti di batas Senja → Tengah Malam; keterangan jangan melintasinya.
        if (b.y0 < area.h / 2 && b.y1 > area.h / 2) cost += 40
        for (const t of taken) if (boxesHit(t, b, 8)) cost += 500
        if (!best || cost < best.cost) best = { side, x, y, b, cost }
      })
      // Hanya ditaruh di dalam air kalau ada tempat bersih.
      if (best && best.cost < 12) {
        const mid = (best.b.y0 + best.b.y1) / 2
        out[n.key] = { ...best, ink: ZONES[Math.min(ZONES.length - 1, Math.max(0, Math.floor(mid / band)))].ink }
        taken.push(best.b)
      }
    }
    // Semua di dalam air, atau semua jadi keterangan di bawah gambar: jangan campur.
    if (notes.some((n) => noteSizes[n.key] && !out[n.key])) return {}
    return out
  }, [area, active, notes, noteSizes, narrow, gutter, maxDays])

  const noteIds = new Set(notes.map((n) => n.report.id))
  // Keterangan yang tidak muat di dalam air (setelah ukuran terukur) tampil di bawah gambar.
  const captions = loading || !area ? [] : notes.filter((n) => noteSizes[n.key] && !placements[n.key])
  const abyssNow = active.filter((r) => zoneIndex(r.depth_m) === ZONES.length - 1).length
  const abyssThen = active.filter((r) => zoneIndex(depthAfter(r, ahead)) === ZONES.length - 1).length

  // Penunjuk kedalaman: garis putus-putus mengikuti kursor, seperti layar alat sonar.
  function onPointerMove(e) {
    if (e.pointerType === 'touch') return
    const rect = waterRef.current.getBoundingClientRect()
    const fy = (e.clientY - rect.top) / rect.height
    if (fy < 0 || fy > 1) {
      setProbe(null)
      return
    }
    setProbe({ x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, depth: depthAt(fy) })
  }
  const probeZone = probe ? ZONES[zoneIndex(probe.depth)] : null

  return (
    <section aria-label="Penampang kedalaman laporan">
      <div ref={trackRef} style={pin ? { height: pin.h + pin.travel } : undefined}>
        <div ref={setPinNode} className={pin ? 'sticky' : undefined} style={pin ? { top: pin.top } : undefined}>
          {/* Permukaan air */}
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pb-4 text-[14px] md:px-6">
            <p>
              <span className="font-semibold">Permukaan.</span>{' '}
              <span className="text-ink-2">
                {loading ? 'Memuat laporan…' : `${nf.format(doneCount)} laporan sudah ditangani dan diangkat ke permukaan.`}
              </span>
            </p>
            <TimeControl
              ahead={days}
              playing={playing}
              onPlay={togglePlay}
              onChange={(v) => {
                setPlaying(false)
                setAhead(v)
              }}
            />
          </div>

          <div
            ref={waterRef}
            className="relative h-[clamp(340px,calc(100svh-330px),480px)] md:h-[clamp(480px,calc(100svh-230px),640px)]"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setProbe(null)}
          >
            <SurfaceWaves />
            {/* Lapisan zona: bidang warna rata dari tepi ke tepi */}
            <div className="absolute inset-0 flex flex-col" aria-hidden="true">
              {ZONES.map((z) => (
                <div key={z.id} className="relative flex-1" style={{ background: z.color, color: z.ink }}>
                  <div className="absolute top-2 left-0 pl-[max(16px,calc((100vw-1240px)/2+24px))] md:top-3">
                    <p className="font-display text-[19px] leading-none font-semibold md:text-[24px]">{z.short}</p>
                    <p className="mt-1 text-[12px] md:text-[13px]">{zoneRange(z)}</p>
                  </div>
                </div>
              ))}
            </div>

            {probe && hover == null && (
              <div className="pointer-events-none absolute inset-x-0 z-[5]" style={{ top: probe.y }} aria-hidden="true">
                <div className="border-t border-dashed opacity-60" style={{ borderColor: probeZone.ink }} />
                <span
                  className="absolute -translate-y-[calc(100%+5px)] rounded-[3px] bg-deep-900 px-1.5 py-0.5 font-display text-[15px] leading-tight font-semibold whitespace-nowrap text-ink tabular-nums shadow-sm"
                  style={{ left: Math.min(probe.x + 12, probe.w - 96) }}
                >
                  {formatDepth(Math.round(probe.depth / 10) * 10)}
                </span>
              </div>
            )}

            {/* Pelampung laporan */}
            <div ref={areaRef} className="absolute inset-0 mx-auto max-w-[1240px]">
              {active.map((r) => {
                const depth = depthAfter(r, ahead)
                const { x, y } = positionOf(r, gutter, maxDays, ahead)
                const size = dotSize(r, narrow)
                const isHover = hover === r.id
                const noted = noteIds.has(r.id)
                const zi = zoneIndex(depth)
                const zone = ZONES[zi]
                const h = hashOf(r.id)
                const delay = h % 450
                const sunk = phase !== 'surface'
                const transition =
                  phase === 'sinking'
                    ? `top ${Math.round(900 + y * 14)}ms cubic-bezier(.3,.7,.25,1) ${delay}ms, opacity 250ms ease ${delay}ms`
                    : 'top 450ms cubic-bezier(.3,.7,.25,1), opacity 250ms ease'
                return (
                  <Link
                    key={r.id}
                    to={`/laporan/${r.code}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full focus-visible:outline-white"
                    style={{ left: `${x}%`, top: sunk ? `${y}%` : '0%', opacity: sunk ? 1 : 0, transition, zIndex: isHover ? 30 : 10 }}
                    onMouseEnter={() => setHover(r.id)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(r.id)}
                    onBlur={() => setHover(null)}
                    aria-label={`${r.category_label}, kedalaman ${formatDepth(r.depth_m)}, dibiarkan ${formatDays(r.days_open)}, ${1 + r.support_count} warga`}
                  >
                    <span
                      className="bob block"
                      style={{ '--bob': `${BOB[zi]}px`, '--bob-dur': `${3 + (h % 17) / 10}s`, '--bob-delay': `-${(h % 29) / 10}s` }}
                    >
                      <span
                        className="block rounded-full border-2 border-white bg-sonar-400 transition-transform duration-150"
                        style={{
                          width: size,
                          height: size,
                          transform: isHover ? 'scale(1.3)' : undefined,
                          boxShadow: noted ? `0 0 0 3px ${zone.color}, 0 0 0 5px ${zone.ink}` : undefined,
                        }}
                      />
                    </span>
                    {isHover && <Tip report={r} depth={depth} ahead={days} x={x} />}
                  </Link>
                )
              })}

              {/* Keterangan tetap untuk dua laporan yang menjelaskan cara kerja kedalaman */}
              {!loading &&
                notes.map((n) => {
                  const p = placements[n.key]
                  const shown = p && hover !== n.report.id && days === 0 && phase === 'live'
                  return (
                    <div
                      key={n.key}
                      ref={(el) => {
                        noteRefs.current[n.key] = el
                      }}
                      aria-hidden="true"
                      className={`pointer-events-none absolute z-20 w-max max-w-[200px] text-[13px] leading-snug transition-opacity duration-300 sm:max-w-[250px] md:text-[14px] ${
                        p?.side.includes('w') ? 'text-right' : ''
                      }`}
                      style={{
                        left: p ? p.x : 0,
                        top: p ? p.y : 0,
                        color: p?.ink,
                        opacity: shown ? 1 : 0,
                        visibility: shown ? 'visible' : 'hidden',
                      }}
                    >
                      <p className="font-display text-[16px] leading-tight font-semibold md:text-[18px]">{n.title}</p>
                      <p>{n.body}</p>
                    </div>
                  )
                })}
            </div>

            {/* Saat waktu diputar maju, air dangkal kosong: angkanya ditaruh di sana agar tidak menutupi pelampung */}
            {days > 0 && (
              <div
                className="pointer-events-none absolute inset-x-0 top-3 z-20 text-center text-abyss-950 md:top-6"
                style={{ paddingLeft: `${gutter / 2}%` }}
              >
                <p className="font-display text-[32px] leading-none font-bold tabular-nums md:text-[44px]">+{days} hari</p>
                <p className="mt-1 text-[13px] md:text-[15px]">
                  {nf.format(abyssThen)} laporan di Abisal, sekarang {nf.format(abyssNow)}
                </p>
                {days >= AHEAD_MAX && (
                  <p className="rise-in mt-1.5 text-[13px] font-semibold md:text-[15px]">Karena itu, yang paling dalam ditangani lebih dulu.</p>
                )}
              </div>
            )}
            {pin && days === 0 && phase === 'live' && (
              <div
                className="pointer-events-none absolute inset-x-0 top-4 z-20 flex justify-center text-abyss-950 md:top-7"
                style={{ paddingLeft: `${gutter / 2}%` }}
              >
                <p className="rise-in flex items-center gap-1.5 text-[14px] font-semibold md:text-[16px]">
                  <ChevronsDown className="bob size-4 md:size-5" style={{ '--bob': '2px' }} aria-hidden="true" />
                  Gulir untuk memajukan waktu
                </p>
              </div>
            )}
          </div>

          <div className="mx-auto flex max-w-[1240px] justify-between px-4 pt-2 text-[13px] text-ink-2 md:px-6">
            <span style={{ paddingLeft: `${gutter}%` }}>← dilaporkan {formatDays(maxDays)} lalu</span>
            <span>hari ini →</span>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-4 max-w-[1240px] px-4 md:px-6">
        {captions.length > 0 && (
          <ul className="space-y-2 text-[14px]">
            {captions.map((n) => (
              <li key={n.key} className="flex items-start gap-2.5">
                <span className="mt-1 size-3 shrink-0 rounded-full border-2 border-white bg-sonar-400 ring-2 ring-ink" aria-hidden="true" />
                <Link to={`/laporan/${n.report.code}`} className="hover:underline">
                  <strong className="font-display text-[16px] font-semibold">{n.title}</strong>{' '}
                  <span className="text-ink-2">{n.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[13px] text-ink-2">
          Data simulasi untuk demo, langsung dari database. Arahkan kursor ke air untuk membaca kedalaman, atau ketuk pelampung
          untuk membuka laporannya.
        </p>
      </div>
    </section>
  )
}

function TimeControl({ ahead, playing, onPlay, onChange }) {
  return (
    <div className="flex w-full items-center gap-3 sm:w-auto">
      <span className="shrink-0 text-[14px] font-semibold">Kalau dibiarkan</span>
      <button
        type="button"
        onClick={onPlay}
        aria-label={playing ? 'Jeda' : `Putar ${AHEAD_MAX} hari ke depan`}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-ink text-deep-900 transition hover:bg-white active:translate-y-px"
      >
        {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4 translate-x-px" aria-hidden="true" />}
      </button>
      <input
        type="range"
        min={0}
        max={AHEAD_MAX}
        step={1}
        value={ahead}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Hari ke depan tanpa penanganan"
        aria-valuetext={`${ahead} hari lagi`}
        className="sonar-range min-w-0 flex-1 sm:w-[220px] sm:flex-none"
        style={{ '--fill': `${(ahead / AHEAD_MAX) * 100}%` }}
      />
      <span className="w-[72px] shrink-0 text-right font-display text-[18px] font-semibold tabular-nums">+{ahead} hari</span>
    </div>
  )
}

// Riak di permukaan: dua lapis gelombang bergerak berlawanan arah dengan kecepatan berbeda.
function waveImage(period, amp) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${period}' height='10' viewBox='0 0 ${period} 10'><path d='M0 5 Q ${period / 4} ${5 - amp} ${period / 2} 5 T ${period} 5 V10 H0 Z' fill='${ZONES[0].color}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
const WAVE_BACK = waveImage(120, 3.5)
const WAVE_FRONT = waveImage(80, 3)

function SurfaceWaves() {
  return (
    <div className="pointer-events-none absolute inset-x-0 -top-[9px] h-[10px] overflow-hidden" aria-hidden="true">
      <div
        className="wave absolute inset-y-0 -left-[120px] right-0 opacity-50"
        style={{ backgroundImage: WAVE_BACK, '--period': '120px', '--dur': '11s', animationDirection: 'reverse' }}
      />
      <div className="wave absolute inset-y-0 -left-[80px] right-0" style={{ backgroundImage: WAVE_FRONT, '--period': '80px', '--dur': '7s' }} />
    </div>
  )
}

function Tip({ report: r, depth, ahead, x }) {
  const side = x > 62 ? 'right-[calc(100%+10px)]' : 'left-[calc(100%+10px)]'
  return (
    <span
      className={`pointer-events-none absolute top-1/2 ${side} w-max max-w-[260px] -translate-y-1/2 rounded-[4px] bg-deep-850 ring-1 ring-line px-2.5 py-1.5 text-left text-[13px] leading-snug text-ink shadow-lg`}
    >
      <span className="block font-semibold">{r.category_label}</span>
      <span className="block text-ink-2">
        {ahead ? `${formatDepth(depth)} dalam ${ahead} hari` : formatDepth(depth)} · dibiarkan {formatDays(r.days_open)} ·{' '}
        {1 + r.support_count} warga
      </span>
    </span>
  )
}
