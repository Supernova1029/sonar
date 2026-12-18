import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { formatDepth, zoneOf } from '../lib/depth.js'

export function ZoneBadge({ depth, showDepth = true, className = '' }) {
  const z = zoneOf(depth)
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink ${className}`} title={`${z.name}: ${z.desc}`}>
      <span className="size-2.5 rounded-[2px]" style={{ background: z.color }} aria-hidden="true" />
      {showDepth && <span className="font-display text-[15px] font-semibold tabular-nums">{formatDepth(depth)}</span>}
      <span className={showDepth ? 'font-normal text-ink-2' : ''}>{z.short}</span>
    </span>
  )
}

export function SimTag({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-[3px] bg-st-warn/15 px-1.5 py-px text-[12px] font-semibold text-[#f3c55a] ${className}`}
      title="Data simulasi untuk keperluan demo"
    >
      Data simulasi
    </span>
  )
}

export function CodeChip({ code, size = 'sm', className = '' }) {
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
      className={`inline-flex items-center gap-1.5 rounded-[4px] bg-ink font-mono font-semibold text-deep-900 ${
        size === 'lg' ? 'px-3 py-2 text-[17px]' : 'px-2 py-1 text-xs'
      } ${className}`}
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
