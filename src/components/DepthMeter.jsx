import { useEffect, useState } from 'react'
import { ZONES, depthPosition, formatDepth, zoneIndex } from '../lib/depth.js'
import { nf } from '../lib/format.js'

const MOVE = 'top 1.3s cubic-bezier(.3,.7,.25,1)'

// Kolom air vertikal, bahasa visual yang sama dengan penampang di beranda:
// empat zona sama tinggi, pelampung oranye di kedalaman laporan.
// Saat muncul, pelampung menyelam dari permukaan (atau dari kedalaman `from`) ke posisinya.
// compact = versi sempit (±120 px): nama zona saja, pelampung di kanan supaya tidak menutupi tulisan.
export default function DepthMeter({ depth, from, done = false, height = 260, delay = 150, compact = false }) {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), delay)
    return () => clearTimeout(t)
  }, [delay])

  const idx = zoneIndex(depth)
  const start = from == null ? 0 : depthPosition(from) * 100
  const pos = settled ? depthPosition(depth) * 100 : start
  return (
    <div
      className="relative overflow-hidden rounded-md"
      style={{ height }}
      role="img"
      aria-label={`Kedalaman ${formatDepth(depth)}, ${ZONES[idx].name}`}
    >
      <div className="absolute inset-0 flex flex-col">
        {ZONES.map((z, i) => (
          <div key={z.id} className={`flex-1 ${compact ? 'px-2 pt-1.5' : 'px-3 pt-2'}`} style={{ background: z.color, color: z.ink }}>
            <p
              className={`font-display ${compact ? 'max-w-[58%] text-[14px] leading-tight' : 'text-[17px] leading-none'} ${
                i === idx ? 'font-bold' : 'font-medium'
              }`}
            >
              {z.short}
            </p>
            {!compact && (
              <p className="mt-1 text-[12px]">
                {z.max === Infinity ? `lebih dari ${nf.format(z.min)} m` : `${nf.format(z.min)}–${nf.format(z.max)} m`}
              </p>
            )}
          </div>
        ))}
      </div>
      <span
        className={`absolute right-0 border-t-2 border-dashed ${compact ? 'left-[76%]' : 'left-[55%]'}`}
        style={{ top: `${pos}%`, borderColor: ZONES[idx].ink, opacity: 0.6, transition: MOVE }}
        aria-hidden="true"
      />
      <span
        className={`absolute -translate-x-1/2 -translate-y-1/2 ${compact ? 'left-[76%]' : 'left-[55%]'}`}
        style={{ top: `${pos}%`, transition: MOVE }}
        aria-hidden="true"
      >
        <span
          className={`bob block size-5 rounded-full border-[3px] ${done ? 'border-st-good bg-white' : 'border-white bg-sonar-400'}`}
          style={{ '--bob': done ? '0px' : '1.5px' }}
        />
      </span>
    </div>
  )
}
