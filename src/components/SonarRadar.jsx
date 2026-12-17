// Visual hero: layar sonar yang menyapu dan menemukan "gema" laporan.
const BLIPS = [
  { x: 64, y: 28, size: 10, delay: '0.4s' },
  { x: 30, y: 60, size: 12, delay: '1.6s' },
  { x: 71, y: 68, size: 14, delay: '2.6s' },
  { x: 41, y: 25, size: 9, delay: '3.5s' },
  { x: 80, y: 46, size: 11, delay: '4.3s' },
  { x: 22, y: 38, size: 8, delay: '2.1s' },
]

export default function SonarRadar({ className = '' }) {
  return (
    <div className={`relative aspect-square ${className}`} aria-hidden="true">
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.12),rgba(6,26,46,0)_70%)] ring-1 ring-sonar-400/25" />
      {[12.5, 25, 37.5].map((inset) => (
        <div key={inset} className="absolute rounded-full ring-1 ring-sonar-400/20" style={{ inset: `${inset}%` }} />
      ))}
      <div className="absolute top-1/2 right-0 left-0 h-px bg-sonar-400/15" />
      <div className="absolute top-0 bottom-0 left-1/2 w-px bg-sonar-400/15" />
      <div className="absolute inset-0 animate-sweep rounded-full bg-[conic-gradient(from_0deg,rgba(45,212,191,0.38),rgba(45,212,191,0)_22%)]" />
      {BLIPS.map((b, i) => (
        <span
          key={i}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${b.x}%`, top: `${b.y}%` }}
        >
          <span
            className="block animate-blip rounded-full bg-sonar-300 shadow-[0_0_14px_2px_rgba(94,234,212,0.55)]"
            style={{ width: b.size, height: b.size, animationDelay: b.delay }}
          />
        </span>
      ))}
      <div className="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sonar-300 shadow-[0_0_22px_6px_rgba(94,234,212,0.55)]" />
      <div className="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 animate-sonar-ping rounded-full border-2 border-sonar-300" />
    </div>
  )
}
