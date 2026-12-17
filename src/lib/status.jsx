import { CircleCheck, Inbox, RotateCcw, Wrench } from 'lucide-react'

export const STATUS = {
  diterima: { label: 'Diterima', color: '#7b8a9a', icon: Inbox },
  diproses: { label: 'Diproses', color: '#d99a06', icon: Wrench },
  selesai: { label: 'Selesai', color: '#0a9e22', icon: CircleCheck },
  dibuka_kembali: { label: 'Dibuka kembali', color: '#e0703c', icon: RotateCcw },
}

export const STATUS_FLOW = ['diterima', 'diproses', 'selesai']

export function StatusBadge({ status, className = '' }) {
  const s = STATUS[status] ?? STATUS.diterima
  const Icon = s.icon
  return (
    <span className={`inline-flex items-center gap-1 text-[13px] font-semibold text-ink ${className}`}>
      <Icon className="size-3.5" style={{ color: s.color }} aria-hidden="true" />
      {s.label}
    </span>
  )
}
