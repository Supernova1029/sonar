import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { fetchFeed } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { CATEGORIES, CategoryIcon } from '../lib/categories.jsx'
import { ZONES, zoneOf } from '../lib/depth.js'
import { formatDays, nf, timeAgo } from '../lib/format.js'
import { Card, ErrorNote, SectionTitle, SonarLoader } from '../components/ui.jsx'
import { SimTag, ZoneBadge } from '../components/badges.jsx'

const BAR_COLOR = '#0f766e' // satu seri → satu warna (kontras 5,5:1 di latar putih)

function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}

function computeStats(rows) {
  const active = rows.filter((r) => r.status !== 'selesai')
  const done = rows.filter((r) => r.status === 'selesai')
  const zoneCounts = ZONES.map((z) => ({ ...z, count: active.filter((r) => zoneOf(r.depth_m).id === z.id).length }))
  const perCategory = CATEGORIES.map((c) => {
    const d = done.filter((r) => r.category === c.id)
    return { ...c, n: d.length, avg: mean(d.map((r) => Number(r.days_open))) }
  })
    .filter((c) => c.n > 0)
    .sort((a, b) => b.avg - a.avg)
  return {
    total: rows.length,
    active: active.length,
    processing: active.filter((r) => r.status === 'diproses').length,
    done: done.length,
    avgDays: mean(done.map((r) => Number(r.days_open))),
    supports: rows.reduce((s, r) => s + (r.support_count || 0), 0),
    zoneCounts,
    perCategory,
    deepest: [...active].sort((a, b) => b.depth_m - a.depth_m).slice(0, 5),
    recent: [...done].sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at)).slice(0, 5),
    hasDemo: rows.some((r) => r.is_demo),
  }
}

export default function StatsPage() {
  const { data, error, loading, reload } = useAsync(fetchFeed, [])
  useRealtimeReports(() => reload(true))
  const s = useMemo(() => computeStats(data ?? []), [data])

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:py-10">
      <SectionTitle eyebrow="Pantau publik" title="Seberapa cepat laporan warga ditangani?">
        Semua angka dihitung langsung dari laporan dan bisa dilihat siapa pun, tanpa login.
      </SectionTitle>
      {s.hasDemo && (
        <p className="mt-3 flex items-center gap-2 text-xs text-ink-2">
          <SimTag /> Termasuk data simulasi untuk demo.
        </p>
      )}

      {loading ? (
        <SonarLoader />
      ) : error ? (
        <ErrorNote className="mt-6" error={error} onRetry={() => reload()} />
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Total laporan" value={nf.format(s.total)} sub={`${nf.format(s.done)} sudah selesai`} />
            <Tile label="Belum selesai" value={nf.format(s.active)} sub={`${nf.format(s.processing)} sedang diproses`} />
            <Tile
              label="Rata-rata waktu penanganan"
              value={s.avgDays == null ? '—' : formatDays(s.avgDays)}
              sub="dari laporan masuk sampai selesai"
            />
            <Tile label="Dukungan warga" value={nf.format(s.supports)} sub="pengganti laporan dobel" />
          </dl>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-bold">Sebaran laporan aktif per zona</h2>
              <p className="mt-1 text-sm text-ink-2">Makin banyak di zona dalam, makin besar tunggakan penanganan.</p>
              <ZoneDistribution zones={s.zoneCounts} total={s.active} />
            </Card>
            <Card className="p-5">
              <h2 className="font-bold">Rata-rata waktu penanganan per kategori</h2>
              <p className="mt-1 text-sm text-ink-2">Dihitung dari laporan berstatus Selesai.</p>
              <CategoryBars rows={s.perCategory} />
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-bold">Paling dalam saat ini</h2>
              <p className="mt-1 text-sm text-ink-2">Paling lama dibiarkan atau paling banyak didukung — seharusnya ditangani lebih dulu.</p>
              <ol className="mt-4 divide-y divide-line">
                {s.deepest.map((r, i) => (
                  <ReportRow key={r.id} report={r} rank={i + 1} meta={<ZoneBadge depth={r.depth_m} />} />
                ))}
              </ol>
            </Card>
            <Card className="p-5">
              <h2 className="font-bold">Baru diselesaikan</h2>
              <p className="mt-1 text-sm text-ink-2">Lengkap dengan lama penanganan sejak dilaporkan.</p>
              <ol className="mt-4 divide-y divide-line">
                {s.recent.map((r) => (
                  <ReportRow
                    key={r.id}
                    report={r}
                    meta={<span className="text-xs text-ink-2">ditangani dalam {formatDays(r.days_open)} · {timeAgo(r.resolved_at)}</span>}
                  />
                ))}
              </ol>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

function Tile({ label, value, sub }) {
  return (
    <Card className="p-4">
      <dt className="text-xs font-medium text-ink-2">{label}</dt>
      <dd className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-ink-2">{sub}</dd>}
    </Card>
  )
}

// Batang bertumpuk tunggal dengan jeda 2 px antarsegmen + legenda berangka.
function ZoneDistribution({ zones, total }) {
  if (!total) return <p className="mt-4 text-sm text-ink-2">Tidak ada laporan aktif.</p>
  return (
    <div className="mt-5">
      <div className="flex h-4 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label="Sebaran laporan aktif per zona">
        {zones
          .filter((z) => z.count > 0)
          .map((z) => (
            <div
              key={z.id}
              style={{ width: `${(z.count / total) * 100}%`, background: z.color }}
              title={`${z.name}: ${z.count} laporan`}
            />
          ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-3 text-sm">
        {zones.map((z) => (
          <li key={z.id} className="flex items-center gap-2">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: z.color }} aria-hidden="true" />
            <span className="text-ink-2">{z.short}</span>
            <span className="ml-auto font-semibold tabular-nums">{nf.format(z.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CategoryBars({ rows }) {
  const [hover, setHover] = useState(null)
  if (!rows.length) return <p className="mt-4 text-sm text-ink-2">Belum ada laporan yang selesai.</p>
  const max = Math.max(...rows.map((r) => r.avg))
  return (
    <ul className="mt-5 space-y-3">
      {rows.map((r) => (
        <li
          key={r.id}
          className="group relative"
          onMouseEnter={() => setHover(r.id)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(r.id)}
          onBlur={() => setHover(null)}
          tabIndex={0}
        >
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-ink">
              <CategoryIcon id={r.id} className="size-4 text-ink-2" />
              {r.short}
            </span>
            <span className="font-semibold tabular-nums">{formatDays(r.avg)}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-[4px] bg-foam">
            <div
              className="h-full rounded-r-[4px] transition-opacity"
              style={{ width: `${Math.max(3, (r.avg / max) * 100)}%`, background: BAR_COLOR, opacity: hover && hover !== r.id ? 0.45 : 1 }}
            />
          </div>
          {hover === r.id && (
            <div className="pointer-events-none absolute -top-9 right-0 z-10 rounded-lg bg-abyss-900 px-2.5 py-1.5 text-xs text-white shadow-lg">
              {r.label}: rata-rata {formatDays(r.avg)} · {nf.format(r.n)} laporan selesai
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function ReportRow({ report: r, rank, meta }) {
  return (
    <li>
      <Link to={`/laporan/${r.code}`} className="flex items-center gap-3 py-2.5 hover:bg-foam">
        {rank && <span className="w-5 font-mono text-xs text-ink-2">{rank}</span>}
        <CategoryIcon id={r.category} className="size-5 shrink-0 text-abyss-700" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{r.category_label}</p>
          <div className="mt-0.5">{meta}</div>
        </div>
        <ChevronRight className="size-4 text-ink-2" aria-hidden="true" />
      </Link>
    </li>
  )
}
