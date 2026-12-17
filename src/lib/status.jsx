import { CircleCheck, Inbox, RotateCcw, Wrench } from 'lucide-react'

export const STATUS = {
  diterima: { label: 'Diterima', color: '#7b8a9a', icon: Inbox },
  diproses: { label: 'Diproses', color: '#d99a06', icon: Wrench },
  selesai: { label: 'Selesai', color: '#0aac23', icon: CircleCheck },
  dibuka_kembali: { label: 'Dibuka kembali', color: '#e0703c', icon: RotateCcw },
}

export const STATUS_FLOW = ['diterima', 'diproses', 'selesai']

export function StatusBadge({ status, className = '' }) {
  const s = STATUS[status] ?? STATUS.diterima
  const Icon = s.icon
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-ink ring-1 ring-line ${className}`}
    >
      <Icon className="size-3.5" style={{ color: s.color }} aria-hidden="true" />
      {s.label}
    </span>
  )
}
