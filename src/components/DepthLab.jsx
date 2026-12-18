import { useEffect, useState } from 'react'
import { DAY_METERS, SUPPORT_METERS, ZONES, depthPosition, formatDepth, zoneIndex } from '../lib/depth.js'
import { prefersReducedMotion, useInView, useTween } from '../lib/motion.js'

const WEIGHTS = [
  { w: 1.5, label: '×1,5', sub: 'jalan, kabel, pohon' },
  { w: 1.2, label: '×1,2', sub: 'saluran air, lampu, sampah' },
  { w: 1, label: '×1', sub: 'fasilitas umum, lainnya' },
]
const DAYS_MAX = 120
const SUPPORT_MAX = 100
const nfw = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

// Lab kedalaman: warga dan juri bisa mencoba sendiri bagaimana hari dan dukungan menenggelamkan laporan.
export default function DepthLab({ deepest }) {
  const [w, setW] = useState(1.5)
  const [days, setDays] = useState(0)
  const [sup, setSup] = useState(0)
  const [preset, setPreset] = useState(null)
  const [intro, setIntro] = useState(true)
  const [ref, inView] = useInView({ threshold: 0.35 })

  // Pertama kali terlihat: hari berjalan sendiri dari 0 ke 30 supaya pelampung terlihat tenggelam.
  useEffect(() => {
    if (!inView || !intro) return
    if (prefersReducedMotion()) {
      setDays(30)
      setSup(5)
      setIntro(false)
      return
    }
    let raf = 0
    let t0 = null
    const tick = (now) => {
      if (t0 == null) t0 = now
      const p = Math.min(1, (now - t0) / 2400)
      const e = 1 - (1 - p) * (1 - p)
      setDays(Math.round(30 * e))
      setSup(Math.round(5 * e))
      if (p < 1) raf = requestAnimationFrame(tick)
      else setIntro(false)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, intro])

  const fromDays = w * DAY_METERS * days
  const fromSup = w * SUPPORT_METERS * Math.log(1 + sup)
  const depth = fromDays + fromSup
  const shown = useTween(depth, { duration: 380 })
  const zi = zoneIndex(depth)

  function set(next) {
    setIntro(false)
    setPreset(next.preset ?? null)
    if (next.w != null) setW(next.w)
    if (next.days != null) setDays(next.days)
    if (next.sup != null) setSup(next.sup)
  }

  const presets = [
    { id: 'baru', label: 'Baru masuk', w: 1.5, days: 0, sup: 0 },
    { id: 'viral', label: 'Viral, baru 2 hari', w: 1.5, days: 2, sup: 60 },
    { id: 'sepi', label: 'Sepi, dibiarkan 60 hari', w: 1.5, days: 60, sup: 0 },
  ]
  if (deepest) {
    presets.push({
      id: 'terdalam',
      label: 'Laporan terdalam saat ini',
      w: Number(deepest.weight) || 1,
      days: Math.round(Number(deepest.days_open) || 0),
      sup: Number(deepest.support_count) || 0,
    })
  }

  return (
    <div ref={ref} className="mt-10 grid gap-x-14 gap-y-10 border-t border-white/25 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div>
        <p className="text-[15px] font-semibold">Bobot kategori</p>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-md border border-white/25 p-1" role="radiogroup" aria-label="Bobot kategori">
          {WEIGHTS.map((o) => {
            const on = w === o.w
            return (
              <button
                key={o.w}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ w: o.w })}
                className={`rounded-[4px] px-2 py-2 text-left transition active:translate-y-px ${on ? 'bg-ink text-deep-900' : 'text-white hover:bg-white/10'}`}
              >
                <span className="block font-display text-[21px] leading-none font-semibold">{o.label}</span>
                <span className={`mt-1 block text-[13px] leading-tight ${on ? 'text-deep-900/70' : 'text-white/70'}`}>{o.sub}</span>
              </button>
            )
          })}
        </div>

        <Slider label="Dibiarkan" value={days} max={DAYS_MAX} unit="hari" meters={fromDays} onChange={(v) => set({ days: v })} />
        <Slider label="Dukungan warga" value={sup} max={SUPPORT_MAX} unit="dukungan" meters={fromSup} onChange={(v) => set({ sup: v })} />

        <p className="mt-7 text-[15px] font-semibold">Coba bandingkan</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => set({ ...p, preset: p.id })}
              aria-pressed={preset === p.id}
              className={`rounded-md border px-3 py-1.5 text-[14px] font-semibold transition active:translate-y-px ${
                preset === p.id ? 'border-ink bg-ink text-deep-900' : 'border-white/30 hover:border-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-3 max-w-[36rem] text-[14px] leading-relaxed text-white/75">
          Dukungan dihitung logaritmik: 60 dukungan dalam 2 hari tetap kalah dalam dari laporan sepi yang dibiarkan 60 hari.
          Laporan dari daerah yang jarang bersuara tidak ikut tenggelam di antrean.
        </p>
      </div>

      {/* Di HP hasilnya tampil lebih dulu, supaya efek geseran langsung terlihat */}
      <div className="-order-1 grid grid-cols-[minmax(0,1fr)_92px] gap-6 sm:grid-cols-[minmax(0,1fr)_120px] lg:order-none">
        <div className="min-w-0">
          <p className="text-[15px] text-white/75">Kedalaman laporan</p>
          <p className="mt-1 font-display text-[60px] leading-none font-bold tabular-nums sm:text-[84px]" aria-live="polite">
            {formatDepth(shown)}
          </p>
          <p className="mt-3 text-[18px] font-semibold">
            {ZONES[zi].name} · prioritas {ZONES.length - zi} dari {ZONES.length}
          </p>

          <div className="mt-6" aria-hidden="true">
            <div className="flex h-3 gap-[2px] overflow-hidden rounded-[3px] bg-white/12">
              <span className="bg-white transition-[width] duration-300" style={{ width: depth ? `${(fromDays / depth) * 100}%` : 0 }} />
              <span className="bg-white/45 transition-[width] duration-300" style={{ width: depth ? `${(fromSup / depth) * 100}%` : 0 }} />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px] text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-[2px] bg-white" />
                dari hari: {formatDepth(fromDays)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-[2px] bg-white/45" />
                dari dukungan: {formatDepth(fromSup)}
              </span>
            </div>
          </div>

          <p className="mt-6 font-display text-[18px] leading-snug text-white/90 md:text-[20px]">
            {nfw.format(w)} × (100 m × {days} hari + 400 m × ln(1 + {sup})) ={' '}
            <strong className="font-semibold text-white">{formatDepth(depth)}</strong>
          </p>
        </div>

        <MiniColumn depth={depth} />
      </div>
    </div>
  )
}

function Slider({ label, value, max, unit, meters, onChange }) {
  return (
    <label className="mt-6 block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold">{label}</span>
        <span className="font-display text-[22px] font-semibold tabular-nums">
          {value} {unit}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sonar-range sonar-range--dark mt-1"
        style={{ '--fill': `${(value / max) * 100}%` }}
      />
      <span className="block text-[13px] text-white/65">menambah {formatDepth(meters)}</span>
    </label>
  )
}

// Kolom laut kecil: pelampung bergerak ke kedalaman hasil hitungan.
function MiniColumn({ depth }) {
  const pos = depthPosition(depth) * 100
  return (
    <div className="relative h-[320px] overflow-hidden rounded-md ring-1 ring-white/30 sm:h-[360px]" aria-hidden="true">
      {ZONES.map((z) => (
        <div key={z.id} className="h-1/4 px-2 pt-1.5" style={{ background: z.color, color: z.ink }}>
          <span className="block max-w-[58%] font-display text-[14px] leading-tight font-semibold">{z.short}</span>
        </div>
      ))}
      <span
        className="absolute left-[76%] -translate-x-1/2 -translate-y-1/2 transition-[top] duration-500 ease-out"
        style={{ top: `${pos}%` }}
      >
        <span className="bob block size-6 rounded-full border-[3px] border-white bg-sonar-400 shadow-md" style={{ '--bob': '2px' }} />
      </span>
    </div>
  )
}
