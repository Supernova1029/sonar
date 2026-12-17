import { ZONES, depthPosition, formatDepth, zoneIndex } from '../lib/depth.js'
import { nf } from '../lib/format.js'

// Kolom air vertikal, bahasa visual yang sama dengan penampang di beranda:
// empat zona sama tinggi, pelampung oranye di kedalaman laporan.
export default function DepthMeter({ depth, done = false, height = 260 }) {
  const idx = zoneIndex(depth)
  const pos = depthPosition(depth) * 100
  return (
    <div
      className="relative overflow-hidden rounded-md"
      style={{ height }}
      role="img"
      aria-label={`Kedalaman ${formatDepth(depth)}, ${ZONES[idx].name}`}
    >
      <div className="absolute inset-0 flex flex-col">
        {ZONES.map((z, i) => (
          <div key={z.id} className="flex-1 px-3 pt-2" style={{ background: z.color, color: z.ink }}>
            <p className={`font-display text-[17px] leading-none ${i === idx ? 'font-bold' : 'font-medium'}`}>{z.short}</p>
            <p className="mt-1 text-[12px]">
              {z.max === Infinity ? `lebih dari ${nf.format(z.min)} m` : `${nf.format(z.min)}–${nf.format(z.max)} m`}
            </p>
          </div>
        ))}
      </div>
      <span
        className="absolute right-0 left-[55%] border-t-2 border-dashed"
        style={{ top: `${pos}%`, borderColor: ZONES[idx].ink, opacity: 0.6 }}
        aria-hidden="true"
      />
      <span
        className={`absolute left-[55%] size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] ${
          done ? 'border-st-good bg-white' : 'border-white bg-sonar-400'
        }`}
        style={{ top: `${pos}%` }}
        aria-hidden="true"
      />
    </div>
  )
}
