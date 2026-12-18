import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { FileSpreadsheet, MapPinned } from 'lucide-react'
import { fetchFeed } from '../lib/api.js'
import { datedName, toCsv, toGeoJson } from '../lib/opendata.js'
import { saveBlob } from '../lib/download.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { useInView } from '../lib/motion.js'
import { CATEGORIES } from '../lib/categories.jsx'
import { ZONES, formatDepth, zoneOf } from '../lib/depth.js'
import { countDays, formatDays, nf, timeAgo } from '../lib/format.js'
import { Button, CountUp, ErrorNote, SonarLoader } from '../components/ui.jsx'
import { SimTag } from '../components/badges.jsx'
import BacklogChart, { weeklyBacklog } from '../components/BacklogChart.jsx'

// Satu seri → satu warna netral. Biru laut dipakai khusus untuk kedalaman.
const BAR_COLOR = '#a9bccb'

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
  const deep = zoneCounts.slice(2).reduce((n, z) => n + z.count, 0)
  return {
    total: rows.length,
    active: active.length,
    processing: active.filter((r) => r.status === 'diproses').length,
    done: done.length,
    doneWithProof: done.filter((r) => r.proof_path).length,
    avgDays: mean(done.map((r) => Number(r.days_open))),
    supports: rows.reduce((s, r) => s + (r.support_count || 0), 0),
    zoneCounts,
    deepShare: active.length ? Math.round((deep / active.length) * 100) : 0,
    perCategory,
    deepest: [...active].sort((a, b) => b.depth_m - a.depth_m).slice(0, 5),
    recent: [...done].sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at)).slice(0, 5),
    hasDemo: rows.some((r) => r.is_demo),
    trend: weeklyBacklog(rows),
  }
}

function trendTitle(points) {
  const first = points[0].open
  const last = points[points.length - 1].open
  const weeks = points.length - 1
  if (last > first) return `Tunggakan naik ${nf.format(last - first)} laporan dalam ${weeks} minggu`
  if (last < first) return `Tunggakan turun ${nf.format(first - last)} laporan dalam ${weeks} minggu`
  return `Tunggakan tetap ${nf.format(last)} laporan dalam ${weeks} minggu`
}

export default function StatsPage() {
  const { data, error, loading, reload } = useAsync(fetchFeed, [])
  useRealtimeReports(() => reload(true))
  const s = useMemo(() => computeStats(data ?? []), [data])
  const ready = !loading && !error

  const headline = !ready ? (
    'Seberapa cepat laporan warga ditangani?'
  ) : s.avgDays == null ? (
    'Belum ada laporan yang selesai ditangani.'
  ) : (
    <>
      Rata-rata <CountUp value={s.avgDays} format={countDays} final={formatDays} duration={1600} /> sampai laporan warga ditangani.
    </>
  )

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-8 md:px-6 md:py-12">
      {/* Judul dipasang ulang setelah data siap, jadi jawabannya ikut "muncul ke permukaan" */}
      <h1 key={ready ? 'siap' : 'muat'} data-reveal="title" className="max-w-[20ch] text-[40px] leading-[1.02] font-bold md:text-[60px]">
        {headline}
      </h1>
      <p data-reveal="up" style={{ '--d': '150ms' }} className="mt-4 max-w-[42rem] text-[17px] text-ink-2">
        Dihitung langsung dari laporan warga dan bisa diperiksa siapa pun, tanpa login.{' '}
        {s.hasDemo && (
          <span className="whitespace-nowrap">
            <SimTag /> termasuk data demo.
          </span>
        )}
      </p>

      {loading ? (
        <SonarLoader />
      ) : error ? (
        <ErrorNote className="mt-6" error={error} onRetry={() => reload()} />
      ) : (
        <>
          <div data-reveal="rule" className="mt-10 h-0.5 bg-ink" />
          <dl data-reveal="list" style={{ '--d': '200ms' }} className="grid grid-cols-2 md:grid-cols-4">
            <Figure value={<CountUp value={s.total} />} label="laporan masuk" />
            <Figure value={<CountUp value={s.active} />} label={`belum selesai, ${nf.format(s.processing)} sedang diproses`} />
            <Figure
              value={<CountUp value={s.done} />}
              label={
                s.doneWithProof === s.done
                  ? 'selesai dengan foto bukti'
                  : s.doneWithProof === 0
                    ? 'selesai (data simulasi, tanpa foto bukti)'
                    : `selesai, ${nf.format(s.doneWithProof)} dengan foto bukti`
              }
            />
            <Figure value={<CountUp value={s.supports} />} label="dukungan warga, pengganti laporan dobel" />
          </dl>

          <section className="mt-16">
            <h2 data-reveal="title" className="text-[28px] leading-[1.1] font-bold md:text-[32px]">
              {trendTitle(s.trend)}
            </h2>
            <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-2 max-w-[44rem] text-[16px] text-ink-2">
              Laporan yang belum selesai di akhir tiap minggu. Arahkan kursor atau ketuk grafik untuk melihat laporan masuk dan
              selesai pada minggu itu.
            </p>
            <BacklogChart points={s.trend} />
          </section>

          <div className="mt-16 grid gap-x-16 gap-y-14 lg:grid-cols-2">
            <section>
              <h2 data-reveal="title" className="text-[28px] leading-[1.1] font-bold md:text-[32px]">
                {s.active ? (
                  <>
                    <CountUp value={s.deepShare} format={(v) => `${Math.round(v)}%`} /> laporan aktif sudah tenggelam ke zona dalam
                  </>
                ) : (
                  'Tidak ada laporan aktif'
                )}
              </h2>
              <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-2 text-[16px] text-ink-2">
                Zona Tengah Malam dan Abisal. Makin banyak laporan di sana, makin besar tunggakan penanganan.
              </p>
              <ZoneDistribution zones={s.zoneCounts} total={s.active} />
            </section>
            <section>
              <h2 data-reveal="title" className="text-[28px] leading-[1.1] font-bold md:text-[32px]">
                {s.perCategory.length ? `${s.perCategory[0].short} paling lama ditangani` : 'Waktu penanganan per kategori'}
              </h2>
              <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-2 text-[16px] text-ink-2">
                Rata-rata hari dari laporan masuk sampai selesai, per kategori.
              </p>
              <CategoryBars rows={s.perCategory} />
            </section>
          </div>

          <div className="mt-16 grid gap-x-16 gap-y-14 lg:grid-cols-2">
            <section>
              <h2 data-reveal="title" className="text-[28px] leading-[1.1] font-bold md:text-[32px]">
                Paling dalam saat ini
              </h2>
              <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-2 text-[16px] text-ink-2">
                Paling lama dibiarkan atau paling banyak didukung, seharusnya ditangani lebih dulu.
              </p>
              <ol data-reveal="list" style={{ '--d': '200ms' }} className="mt-5 border-t border-ink">
                {s.deepest.map((r, i) => {
                  const z = zoneOf(r.depth_m)
                  return (
                    <Row
                      key={r.id}
                      to={`/laporan/${r.code}`}
                      rank={i + 1}
                      title={r.category_label}
                      sub={`dibiarkan ${formatDays(r.days_open)} · ${1 + r.support_count} warga`}
                      value={formatDepth(r.depth_m)}
                      valueSub={
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2.5 rounded-[2px]" style={{ background: z.color }} aria-hidden="true" />
                          {z.short}
                        </span>
                      }
                    />
                  )
                })}
              </ol>
            </section>
            <section>
              <h2 data-reveal="title" className="text-[28px] leading-[1.1] font-bold md:text-[32px]">
                Baru diselesaikan
              </h2>
              <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-2 text-[16px] text-ink-2">
                Lengkap dengan lama penanganan sejak dilaporkan.
              </p>
              <ol data-reveal="list" style={{ '--d': '200ms' }} className="mt-5 border-t border-ink">
                {s.recent.map((r) => (
                  <Row
                    key={r.id}
                    to={`/laporan/${r.code}`}
                    title={r.category_label}
                    sub={`selesai ${timeAgo(r.resolved_at)}`}
                    value={formatDays(r.days_open)}
                    valueSub="lama penanganan"
                  />
                ))}
              </ol>
            </section>
          </div>

          <OpenData rows={data ?? []} />
        </>
      )}
    </div>
  )
}

// Keterbukaan informasi publik (SDG 16.10): data mentah di balik halaman ini bisa diunduh siapa pun.
function OpenData({ rows }) {
  const sorted = useMemo(() => [...rows].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)), [rows])
  return (
    <section className="mt-16 border-t-2 border-ink pt-6">
      <h2 data-reveal="title" className="text-[28px] leading-[1.1] font-bold md:text-[32px]">
        Data terbuka
      </h2>
      <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-2 max-w-[44rem] text-[16px] text-ink-2">
        Semua {nf.format(rows.length)} laporan di balik angka-angka ini bisa diunduh dan diperiksa ulang siapa pun, tanpa login:
        lokasi, status, kedalaman, lama penanganan, dan tautan fotonya.
      </p>
      <div data-reveal="up" style={{ '--d': '200ms' }} className="mt-5 flex flex-wrap gap-3">
        <Button variant="ghost" onClick={() => saveBlob(toCsv(sorted), datedName('sonar-laporan', 'csv'))}>
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Unduh CSV
        </Button>
        <Button variant="ghost" onClick={() => saveBlob(toGeoJson(sorted), datedName('sonar-laporan', 'geojson'))}>
          <MapPinned className="size-4" aria-hidden="true" />
          Unduh GeoJSON
        </Button>
      </div>
      <p className="mt-3 max-w-[44rem] text-[14px] text-ink-2">
        CSV bisa dibuka di Google Sheets atau Excel, GeoJSON di QGIS atau geojson.io. Kolom data_simulasi menandai data demo.
      </p>
    </section>
  )
}

function Figure({ value, label }) {
  return (
    <div className="flex flex-col-reverse justify-end border-b border-line py-5 pr-4 md:border-b-0 md:pl-6 md:first:pl-0 md:[&:not(:first-child)]:border-l">
      <dt className="mt-2 text-[15px] text-ink-2">{label}</dt>
      <dd className="font-display text-[48px] leading-none font-bold tabular-nums md:text-[60px]">{value}</dd>
    </div>
  )
}

// Satu batang bertumpuk (jeda 2 px antarsegmen) + label di bawah tiap zona.
function ZoneDistribution({ zones, total }) {
  // Segmen tumbuh dari kiri saat pertama terlihat, berurutan dari zona dangkal ke dalam.
  const [ref, inView] = useInView({ threshold: 0.4 })
  if (!total) return null
  return (
    <div ref={ref} className="mt-6">
      <div className="flex h-12 gap-[2px]" role="img" aria-label="Sebaran laporan aktif per zona">
        {zones
          .filter((z) => z.count > 0)
          .map((z, i) => (
            <div
              key={z.id}
              className="flex items-center justify-center overflow-hidden font-display text-[18px] font-semibold whitespace-nowrap first:rounded-l-[4px] last:rounded-r-[4px]"
              style={{
                width: inView ? `${(z.count / total) * 100}%` : 0,
                transition: `width 700ms cubic-bezier(.3,.7,.25,1) ${i * 110}ms`,
                background: z.color,
                color: z.ink,
              }}
              title={`${z.name}: ${z.count} laporan`}
            >
              {z.count / total >= 0.07 ? nf.format(z.count) : ''}
            </div>
          ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
        {zones.map((z) => (
          <li key={z.id} className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="size-3 shrink-0 translate-y-px rounded-[2px]" style={{ background: z.color }} aria-hidden="true" />
            <span>{z.short}</span>
            <span className="font-semibold tabular-nums">{nf.format(z.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CategoryBars({ rows }) {
  const [hover, setHover] = useState(null)
  const [ref, inView] = useInView({ threshold: 0.3 })
  if (!rows.length) return <p className="mt-4 text-[15px] text-ink-2">Belum ada laporan yang selesai.</p>
  const max = Math.max(...rows.map((r) => r.avg))
  return (
    <ul ref={ref} className="mt-6 space-y-3">
      {rows.map((r, i) => (
        <li
          key={r.id}
          className="relative grid grid-cols-[120px_minmax(0,1fr)_72px] items-center gap-3 outline-offset-4 sm:grid-cols-[150px_minmax(0,1fr)_80px]"
          onMouseEnter={() => setHover(r.id)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(r.id)}
          onBlur={() => setHover(null)}
          tabIndex={0}
        >
          <span className="truncate text-[15px]">{r.short}</span>
          <span className="h-3.5">
            <span
              className="block h-full rounded-r-[4px]"
              style={{
                width: inView ? `${Math.max(3, (r.avg / max) * 100)}%` : 0,
                transition: `width 700ms cubic-bezier(.3,.7,.25,1) ${i * 80}ms, opacity 150ms`,
                background: BAR_COLOR,
                opacity: hover && hover !== r.id ? 0.4 : 1,
              }}
            />
          </span>
          <span className="text-right font-display text-[18px] font-semibold tabular-nums">{formatDays(r.avg)}</span>
          {hover === r.id && (
            <span className="pointer-events-none absolute -top-9 right-0 z-10 rounded-[4px] bg-ink px-2.5 py-1.5 text-[13px] text-deep-900">
              {r.label}: rata-rata {formatDays(r.avg)} dari {nf.format(r.n)} laporan selesai
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function Row({ to, rank, title, sub, value, valueSub }) {
  return (
    <li>
      <Link
        to={to}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-3 transition-colors hover:bg-foam data-[rank]:grid-cols-[28px_minmax(0,1fr)_auto]"
        data-rank={rank ? '' : undefined}
      >
        {rank && <span className="font-display text-[22px] font-semibold text-ink-2 tabular-nums">{rank}</span>}
        <span className="min-w-0">
          <span className="block truncate text-[16px] font-semibold">{title}</span>
          <span className="block text-[14px] text-ink-2">{sub}</span>
        </span>
        <span className="text-right">
          <span className="block font-display text-[22px] leading-tight font-semibold tabular-nums">{value}</span>
          <span className="block text-[13px] text-ink-2">{valueSub}</span>
        </span>
      </Link>
    </li>
  )
}
