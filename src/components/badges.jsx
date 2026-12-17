import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { formatDepth, zoneOf } from '../lib/depth.js'

export function ZoneBadge({ depth, showDepth = true, className = '' }) {
  const z = zoneOf(depth)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ink ring-1 ring-line ${className}`}
      title={`${z.name}: ${z.desc}`}
    >
      <span className="size-2.5 rounded-full" style={{ background: z.color }} aria-hidden="true" />
      {z.short}
      {showDepth && <span className="font-mono font-normal text-ink-2">{formatDepth(depth)}</span>}
    </span>
  )
}

export function SimTag({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-[#fff6dc] px-2 py-0.5 text-[11px] font-semibold text-[#7a5300] ${className}`}
      title="Data simulasi untuk keperluan demo"
    >
      Data simulasi
    </span>
  )
}

export function CodeChip({ code, className = '' }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard tidak tersedia: abaikan */
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-1.5 rounded-lg bg-abyss-900 px-2 py-1 font-mono text-xs font-semibold text-white ${className}`}
      aria-label={`Salin kode lacak ${code}`}
    >
      {code}
      {copied ? (
        <Check className="size-3.5 text-sonar-300" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5 opacity-70" aria-hidden="true" />
      )}
    </button>
  )
}
