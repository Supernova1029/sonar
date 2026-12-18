import { Link } from 'react-router'
import { ChevronRight, Navigation, Users } from 'lucide-react'
import ReportPhoto from './ReportPhoto.jsx'
import { ZoneBadge } from './badges.jsx'
import { StatusBadge } from '../lib/status.jsx'
import { formatDistance, timeAgo } from '../lib/format.js'

// Satu baris laporan. Dengan onSelect: klik memilih laporan di peta.
// Tanpa onSelect: klik langsung membuka halaman detail.
export default function ReportListItem({ report: r, active = false, onSelect, distance = null }) {
  const href = `/laporan/${r.code}`
  const hit = (className, children, label) =>
    onSelect ? (
      <button type="button" onClick={onSelect} className={className} aria-label={label}>
        {children}
      </button>
    ) : (
      <Link to={href} className={className} aria-label={label}>
        {children}
      </Link>
    )

  return (
    <div className={`flex gap-3 px-4 py-3 transition-colors ${active ? 'bg-sonar-400/12' : 'hover:bg-foam'}`}>
      {hit(
        'shrink-0',
        <ReportPhoto path={r.thumb_path || r.photo_path} category={r.category} className="size-16 rounded-md" />,
        onSelect ? `Tampilkan ${r.category_label} di peta` : undefined,
      )}
      <div className="min-w-0 flex-1">
        {hit(
          'block w-full text-left',
          <>
            <p className="truncate text-[16px] font-semibold">{r.category_label}</p>
            <p className="line-clamp-1 text-[14px] text-ink-2">{r.description || 'Tanpa keterangan'}</p>
          </>,
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {r.status === 'selesai' ? <StatusBadge status="selesai" /> : <ZoneBadge depth={r.depth_m} />}
          {r.status === 'diproses' && <StatusBadge status="diproses" />}
          <span className="inline-flex items-center gap-1 text-[13px] text-ink-2" title="Warga terdampak (pelapor + pendukung)">
            <Users className="size-3.5" aria-hidden="true" />
            {1 + r.support_count} warga
          </span>
          <span className="text-[13px] text-ink-2">{timeAgo(r.created_at)}</span>
          {distance != null && (
            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink" title="Jarak dari lokasimu">
              <Navigation className="size-3.5 text-sonar-300" aria-hidden="true" />
              {formatDistance(distance)}
            </span>
          )}
        </div>
      </div>
      <Link
        to={href}
        className="self-center rounded-md p-1.5 text-ink-2 hover:bg-deep-700 hover:text-ink"
        aria-label={`Buka detail laporan ${r.code}`}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </Link>
    </div>
  )
}
