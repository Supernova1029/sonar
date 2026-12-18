import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Check, ThumbsUp } from 'lucide-react'
import { ZONES } from '../lib/depth.js'
import { prefersReducedMotion, useInView } from '../lib/motion.js'

// Satuan gambar (viewBox 560×420). Radius pindai 100 m = 150 satuan.
const W = 560
const H = 420
const R = 150
const PING_MS = 1200
const START = { x: 282, y: 212 }
const GLIDE = 'transform 380ms cubic-bezier(.3,.7,.25,1)'

// Laporan contoh di sekitar titik pelapor (ilustrasi, bukan data sungguhan).
const SAMPLES = [
  { id: 'a', label: 'Jalan berlubang', same: true, x: 330, y: 244, zone: 2, warga: 14 },
  { id: 'b', label: 'Lampu jalan mati', x: 196, y: 160, zone: 1, warga: 3 },
  { id: 'c', label: 'Saluran air tersumbat', x: 366, y: 330, zone: 0, warga: 5 },
  { id: 'd', label: 'Jalan berlubang', same: true, x: 500, y: 240, zone: 1, warga: 2 },
  { id: 'e', label: 'Pohon rawan tumbang', x: 92, y: 318, zone: 3, warga: 9 },
  { id: 'f', label: 'Sampah menumpuk', x: 452, y: 96, zone: 2, warga: 4 },
]

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const easeOut = (t) => 1 - (1 - t) * (1 - t)
const pct = (x, y) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

// Simulasi deteksi Sonar di beranda: geser pin, gelombang memancar, laporan dalam 100 m terdeteksi.
export default function ScanDemo() {
  const svgRef = useRef(null)
  const pingRaf = useRef(0)
  const dragging = useRef(false)
  const [pin, setPin] = useState(START)
  const [drag, setDrag] = useState(false)
  const [touched, setTouched] = useState(false)
  const [focused, setFocused] = useState(false)
  const [ping, setPing] = useState(() => (prefersReducedMotion() ? null : 0))
  const [supported, setSupported] = useState(() => new Set())
  const [figRef, inView] = useInView({ threshold: 0.4 })

  function runPing() {
    cancelAnimationFrame(pingRaf.current)
    if (prefersReducedMotion()) {
      setPing(null)
      return
    }
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / PING_MS)
      setPing(p < 1 ? p : null)
      if (p < 1) pingRaf.current = requestAnimationFrame(tick)
    }
    pingRaf.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => cancelAnimationFrame(pingRaf.current), [])
  useEffect(() => {
    if (inView) runPing()
  }, [inView])

  function toSvg(e) {
    const m = svgRef.current?.getScreenCTM()
    if (!m) return pin
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: clamp(p.x, 24, W - 24), y: clamp(p.y, 24, H - 24) }
  }

  function place(next) {
    setPin(next)
    setTouched(true)
    runPing()
  }

  const results = useMemo(
    () => SAMPLES.map((s) => ({ ...s, dist: Math.hypot(s.x - pin.x, s.y - pin.y) * (100 / R) })),
    [pin],
  )
  const reach = ping == null ? Infinity : easeOut(ping) * 100
  const found = results
    .filter((r) => r.dist <= 100 && r.dist <= reach)
    .sort((a, b) => Number(!!b.same) - Number(!!a.same) || a.dist - b.dist)
  const scanning = ping != null
  const glide = drag ? 'none' : GLIDE

  function onKey(e) {
    const step = e.shiftKey ? 30 : 12
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (moves[e.key]) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]
      setPin((p) => ({ x: clamp(p.x + dx, 24, W - 24), y: clamp(p.y + dy, 24, H - 24) }))
      setTouched(true)
      setPing(null)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      runPing()
    }
  }

  return (
    <figure ref={figRef} className="m-0">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#0a2136] ring-1 ring-line select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 size-full cursor-crosshair"
          onClick={(e) => {
            if (e.target.closest?.('[data-pin]')) return
            place(toSvg(e))
          }}
          role="group"
          aria-label="Simulasi deteksi Sonar"
        >
          {/* Peta tiruan: taman, jalan besar, dan gang */}
          <rect x="34" y="268" width="150" height="128" rx="8" fill="#0d2a40" />
          <g stroke="#17405f" strokeLinecap="round" fill="none">
            <path d="M0 240 H560" strokeWidth="28" />
            <path d="M366 0 V420" strokeWidth="22" />
            <path d="M0 160 H366" strokeWidth="13" />
            <path d="M366 96 H560" strokeWidth="13" />
          </g>
          <path d="M0 240 H560" stroke="#2a5a80" strokeWidth="1.5" strokeDasharray="12 12" />

          {/* Radius pindai + gelombang sonar, ikut titik */}
          <g style={{ transform: `translate(${pin.x}px, ${pin.y}px)`, transition: glide }}>
            <circle r={R} fill="#6fbbdc" fillOpacity=".1" stroke="#e6eff5" strokeOpacity=".5" strokeDasharray="6 6" strokeWidth="1.5" />
            {scanning && (
              <circle
                r={Math.max(1, R * easeOut(ping))}
                fill="#6fbbdc"
                fillOpacity={0.16 * (1 - ping)}
                stroke="#ff5a1f"
                strokeWidth="3"
                strokeOpacity={1 - ping * 0.85}
              />
            )}
          </g>

          {results.map((s) => {
            const hit = s.dist <= 100 && s.dist <= reach
            return hit ? (
              <g key={`${s.id}-on`} className="svg-pop">
                <circle cx={s.x} cy={s.y} r={s.same ? 11 : 9} fill={ZONES[s.zone].color} stroke="#e6eff5" strokeWidth="3" />
              </g>
            ) : (
              <circle key={`${s.id}-off`} cx={s.x} cy={s.y} r="7" fill="#0a2136" stroke="#5f84a3" strokeWidth="2.5" />
            )
          })}

          {/* Pin pelapor: bisa diseret, ketuk peta untuk memindahkan */}
          <g style={{ transform: `translate(${pin.x}px, ${pin.y}px)`, transition: glide }}>
            {!touched && <circle r="11" fill="none" stroke="#ff5a1f" strokeWidth="2.5" className="svg-ping" />}
            {focused && <circle r="19" fill="none" stroke="#e6eff5" strokeWidth="2" />}
            <circle r="11" fill="#ff5a1f" stroke="#fff" strokeWidth="3.5" />
            <circle
              data-pin=""
              r="30"
              fill="transparent"
              tabIndex={0}
              role="button"
              aria-label="Titik laporan. Seret, atau geser dengan tombol panah lalu tekan Enter untuk memindai."
              style={{ cursor: drag ? 'grabbing' : 'grab', touchAction: 'none', outline: 'none' }}
              onPointerDown={(e) => {
                try {
                  e.currentTarget.setPointerCapture(e.pointerId)
                } catch {
                  // sebagian browser lama menolak capture; seret tetap jalan selama kursor di atas pin
                }
                cancelAnimationFrame(pingRaf.current)
                setPing(null)
                dragging.current = true
                setDrag(true)
                setTouched(true)
              }}
              onPointerMove={(e) => {
                if (dragging.current) setPin(toSvg(e))
              }}
              onPointerUp={() => {
                if (!dragging.current) return
                dragging.current = false
                setDrag(false)
                runPing()
              }}
              onPointerCancel={() => {
                dragging.current = false
                setDrag(false)
              }}
              onKeyDown={onKey}
              onKeyUp={(e) => e.key.startsWith('Arrow') && runPing()}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
          </g>
        </svg>

        {/* Jarak di atas setiap laporan yang terdeteksi, seperti di peta halaman Lapor */}
        {found.map((s) => (
          <span
            key={s.id}
            className="pop-in pointer-events-none absolute rounded-[3px] bg-ink px-1.5 font-display text-[13px] leading-[1.35] font-semibold text-deep-900 tabular-nums md:text-[14px]"
            style={{ ...pct(s.x, s.y), translate: '-50% calc(-100% - 13px)' }}
          >
            {Math.round(s.dist)} m
          </span>
        ))}
        {/* Label penjelas hanya sampai warga mulai mencoba, supaya tidak menutupi jarak laporan */}
        <span
          className="halo pointer-events-none absolute text-[13px] font-semibold whitespace-nowrap transition-opacity duration-300 md:text-[14px]"
          style={{ ...pct(pin.x, pin.y), translate: '-50% calc(-100% - 15px)', opacity: touched ? 0 : 1 }}
        >
          Titik kerusakanmu
        </span>
        <span
          className="pointer-events-none absolute rounded-[3px] bg-deep-900/85 px-1 text-[12px] text-ink-2 transition-opacity duration-300"
          style={{ ...pct(pin.x - R + 10, pin.y), translate: '0 -50%', opacity: touched ? 0 : 1 }}
        >
          radius 100 m
        </span>
        <p className="pointer-events-none absolute top-2.5 left-2.5 max-w-[72%] rounded-[4px] bg-deep-950/90 px-2 py-1 text-[13px] leading-snug text-white">
          Misal kamu melaporkan jalan berlubang. Seret pin oranye atau ketuk peta.
        </p>
      </div>

      <figcaption className="mt-4 rounded-md border-2 border-ink p-3 md:p-4">
        <p className="font-display text-[21px] leading-tight font-semibold md:text-[23px]">
          {scanning
            ? 'Memindai radius 100 m…'
            : found.length
              ? `Sonar menemukan ${found.length} laporan dalam 100 m`
              : 'Tidak ada laporan dalam 100 m'}
        </p>
        {found.length > 0 ? (
          <ul className="mt-2">
            {found.map((r) => {
              const done = supported.has(r.id)
              return (
                <li key={r.id} className="rise-in flex items-center gap-3 border-t border-line py-2">
                  <span className="w-[52px] shrink-0 font-display text-[19px] font-semibold tabular-nums">{Math.round(r.dist)} m</span>
                  <span className="min-w-0 flex-1 text-[15px] leading-tight">
                    <span className="font-semibold">{r.label}</span>{' '}
                    {r.same && (
                      <span className="rounded-[3px] bg-sonar-200 text-abyss-950 px-1.5 text-[12px] font-semibold whitespace-nowrap">kategori sama</span>
                    )}
                    <span className="mt-0.5 block text-[13px] text-ink-2">{r.warga + (done ? 1 : 0)} warga</span>
                  </span>
                  {r.same &&
                    (done ? (
                      <span className="pop-in inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line px-2.5 text-[14px] font-semibold">
                        <Check className="size-4 text-st-good" aria-hidden="true" />
                        Didukung
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSupported((s) => new Set(s).add(r.id))}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-sonar-400 px-2.5 text-[14px] font-semibold text-abyss-950 transition hover:bg-sonar-500 active:translate-y-px"
                      >
                        <ThumbsUp className="size-4" aria-hidden="true" />
                        Dukung
                      </button>
                    ))}
                </li>
              )
            })}
          </ul>
        ) : (
          !scanning && <p className="mt-1 text-[15px] text-ink-2">Laporanmu akan jadi yang pertama di titik ini.</p>
        )}
        {supported.size > 0 && (
          <p className="rise-in mt-2 border-t border-line pt-2 text-[14px] text-ink-2">
            Tidak ada laporan dobel: dukunganmu menambah kedalaman laporan yang sudah ada.{' '}
            <Link to="/lapor" className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-sonar-400 decoration-2 underline-offset-4">
              Coba yang sungguhan
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </p>
        )}
      </figcaption>
    </figure>
  )
}
