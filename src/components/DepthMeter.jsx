import { ZONES, formatDepth, zoneIndex } from '../lib/depth.js'
import { nf } from '../lib/format.js'

// Kolom air vertikal: empat zona sama tinggi (skala ordinal), penanda di posisi laporan.
export default function DepthMeter({ depth, height = 224 }) {
  const idx = zoneIndex(depth)
  const zone = ZONES[idx]
  const within = zone.max === Infinity ? Math.min(1, (depth - zone.min) / 4000) : (depth - zone.min) / (zone.max - zone.min)
  const pos = ((idx + Math.max(0, Math.min(1, within))) / ZONES.length) * 100

  return (
    <div className="flex" style={{ height }} role="img" aria-label={`Kedalaman ${formatDepth(depth)}, ${zone.name}`}>
      <div className="relative flex w-9 flex-col gap-[2px]">
        {ZONES.map((z) => (
          <div key={z.id} className="flex-1 first:rounded-t-lg last:rounded-b-lg" style={{ background: z.color }} />
        ))}
        <div
          className="absolute -right-2 -left-2 h-[3px] rounded-full bg-sonar-400 shadow-[0_0_0_2px_white]"
          style={{ top: `calc(${pos}% - 1.5px)` }}
          aria-hidden="true"
        />
      </div>
      <div className="ml-3 flex flex-col gap-[2px]">
        {ZONES.map((z, i) => (
          <div key={z.id} className={`flex flex-1 flex-col justify-center text-xs ${i === idx ? 'font-bold text-ink' : 'text-ink-2'}`}>
            <span>{z.short}</span>
            <span className="font-mono text-[10.5px] font-normal">
              {z.max === Infinity ? `≥ ${nf.format(z.min)} m` : `${nf.format(z.min)}–${nf.format(z.max)} m`}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
