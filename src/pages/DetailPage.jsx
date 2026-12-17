import { useState } from 'react'
import { Link, useParams } from 'react-router'
import L from 'leaflet'
import { Circle, MapContainer, Marker } from 'react-leaflet'
import { ArrowLeft, Check, Gauge, RotateCcw, SearchX, ThumbsUp, Users } from 'lucide-react'
import { fetchEvents, fetchReport, myRelations, photoUrl, reopenReport, supportReport } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { BaseTiles, SCAN_RADIUS, pinIcon } from '../lib/map.jsx'
import { CategoryIcon } from '../lib/categories.jsx'
import { STATUS, STATUS_FLOW, StatusBadge } from '../lib/status.jsx'
import { depthBreakdown, formatDepth, zoneOf } from '../lib/depth.js'
import { errorMessage, formatDate, formatDays, nf, timeAgo } from '../lib/format.js'
import { Button, Card, EmptyState, ErrorNote, SonarLoader } from '../components/ui.jsx'
import { CodeChip, SimTag } from '../components/badges.jsx'
import DepthMeter from '../components/DepthMeter.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'

export default function DetailPage() {
  const { code } = useParams()
  const { data, error, loading, reload } = useAsync(async () => {
    const report = await fetchReport(code)
    if (!report) return { report: null }
    const [events, relations] = await Promise.all([fetchEvents(report.id), myRelations()])
    return { report, events, relation: relations.get(report.id) ?? null }
  }, [code])
  useRealtimeReports(() => reload(true))

  if (loading) return <SonarLoader label="Memuat laporan…" />
  if (error)
    return (
      <Page>
        <ErrorNote error={error} onRetry={() => reload()} />
      </Page>
    )
  if (!data?.report)
    return (
      <Page>
        <EmptyState
          icon={SearchX}
          title="Laporan tidak ditemukan"
          text={`Tidak ada laporan dengan kode ${code}. Periksa lagi kode lacaknya.`}
          action={
            <Button to="/laporanku" variant="ghost">
              Cari kode lain
            </Button>
          }
        />
      </Page>
    )

  const { report: r, events, relation } = data
  const refresh = () => reload(true)

  return (
    <Page>
      <Link to="/peta" className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Peta laporan
      </Link>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <CodeChip code={r.code} />
            <StatusBadge status={r.status} />
            {r.reopen_count > 0 && <StatusBadge status="dibuka_kembali" />}
            {r.is_demo && <SimTag />}
          </div>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-extrabold tracking-tight md:text-3xl">
            <CategoryIcon id={r.category} className="size-7 shrink-0 text-abyss-700" />
            {r.category_label}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Dilaporkan {timeAgo(r.created_at)} · {formatDate(r.created_at)}
          </p>
        </div>
        <SupportAction report={r} relation={relation} onDone={refresh} />
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            {r.proof_path && r.status === 'selesai' ? (
              <BeforeAfter report={r} />
            ) : (
              <ReportPhoto path={r.photo_path} category={r.category} alt={`Foto ${r.category_label}`} className="aspect-[4/3] w-full" large />
            )}
            {r.description && <p className="p-4 text-[15px] leading-relaxed md:p-5">{r.description}</p>}
          </Card>

          <Card className="p-4 md:p-5">
            <h2 className="font-bold">Riwayat penanganan</h2>
            <StatusFlow status={r.status} />
            <Timeline events={events} />
            {r.status === 'selesai' && (
              <p className="mt-4 rounded-xl bg-foam p-3 text-sm">
                Ditangani dalam <b>{formatDays(r.days_open)}</b> sejak dilaporkan.
              </p>
            )}
          </Card>

          {r.status === 'selesai' && relation && <ReopenBox report={r} onDone={refresh} />}
        </div>

        <div className="space-y-6">
          <DepthCard report={r} />
          <Card className="overflow-hidden">
            <div className="h-56">
              <MiniMap report={r} />
            </div>
            <p className="border-t border-line px-4 py-2.5 font-mono text-xs text-ink-2">
              {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
            </p>
          </Card>
        </div>
      </div>
    </Page>
  )
}

function Page({ children }) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-6 md:py-8">{children}</div>
}

function SupportAction({ report: r, relation, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const total = 1 + r.support_count
  const pill = (content) => (
    <span className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold ring-1 ring-line">{content}</span>
  )

  if (r.status === 'selesai')
    return pill(
      <>
        <Users className="size-4 text-ink-2" aria-hidden="true" /> {nf.format(total)} warga terdampak
      </>,
    )
  if (relation === 'pelapor')
    return pill(
      <>
        <Check className="size-4 text-sonar-700" aria-hidden="true" /> Laporanmu · {nf.format(total)} warga
      </>,
    )
  if (relation === 'pendukung')
    return pill(
      <>
        <Check className="size-4 text-sonar-700" aria-hidden="true" /> Kamu sudah mendukung · {nf.format(total)} warga
      </>,
    )

  async function support() {
    setBusy(true)
    setError(null)
    try {
      await supportReport(r.id)
      await onDone()
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="sonar" loading={busy} onClick={support}>
        <ThumbsUp className="size-4" aria-hidden="true" />
        Dukung · {nf.format(total)} warga
      </Button>
      {error && <p className="max-w-xs text-right text-xs text-danger">{errorMessage(error)}</p>}
    </div>
  )
}

function DepthCard({ report: r }) {
  const zone = zoneOf(r.depth_m)
  const b = depthBreakdown(r)
  const resolved = r.status === 'selesai'
  return (
    <Card className="p-4 md:p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Kedalaman laporan</h2>
        <Gauge className="size-5 text-ink-2" aria-hidden="true" />
      </div>
      <div className="mt-4 flex gap-5">
        <DepthMeter depth={r.depth_m} />
        <div className="flex flex-1 flex-col justify-center">
          <p className="font-mono text-3xl font-semibold tracking-tight md:text-4xl">{formatDepth(r.depth_m)}</p>
          <p className="mt-1 text-sm font-bold">{zone.name}</p>
          <p className="mt-0.5 text-sm text-ink-2">
            {resolved ? `Sempat tenggelam sedalam ini sebelum ditangani dalam ${formatDays(r.days_open)}.` : zone.desc}
          </p>
        </div>
      </div>
      <details className="mt-4 rounded-xl bg-foam p-3 text-sm" open>
        <summary className="cursor-pointer font-semibold">Kenapa sedalam ini?</summary>
        <dl className="mt-2 space-y-1.5">
          <Row label={`${resolved ? 'Lama penanganan' : 'Dibiarkan'} ${formatDays(b.days)}`} value={`${nf.format(Math.round(b.fromDays))} m`} />
          <Row label={`${nf.format(b.supports)} dukungan warga`} value={`${nf.format(Math.round(b.fromSupports))} m`} />
          <Row label="Bobot kategori (sudah termasuk)" value={`× ${String(b.weight).replace('.', ',')}`} />
          <div className="border-t border-line pt-1.5">
            <Row label="Total kedalaman" value={formatDepth(r.depth_m)} strong />
          </div>
        </dl>
        <p className="mt-2 text-xs text-ink-2">Rumus: bobot × (100 m × hari + 400 m × ln(1 + dukungan)).</p>
      </details>
    </Card>
  )
}

function Row({ label, value, strong = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? 'font-bold' : ''}`}>
      <dt className={strong ? '' : 'text-ink-2'}>{label}</dt>
      <dd className="font-mono tabular-nums">{value}</dd>
    </div>
  )
}

function StatusFlow({ status }) {
  const current = STATUS_FLOW.indexOf(status)
  return (
    <ol className="mt-4 grid grid-cols-3 gap-[2px] overflow-hidden rounded-xl text-center text-xs font-semibold" aria-label="Tahapan status">
      {STATUS_FLOW.map((s, i) => {
        const reached = i <= current
        const Icon = STATUS[s].icon
        return (
          <li
            key={s}
            className={`flex items-center justify-center gap-1.5 py-2.5 ${reached ? 'bg-abyss-900 text-white' : 'bg-foam text-ink-2'}`}
            aria-current={i === current ? 'step' : undefined}
          >
            <Icon className={`size-3.5 ${reached ? 'text-sonar-300' : ''}`} aria-hidden="true" />
            {STATUS[s].label}
          </li>
        )
      })}
    </ol>
  )
}

function Timeline({ events }) {
  if (!events?.length) return null
  return (
    <ol className="mt-5">
      {events.map((ev, i) => {
        const s = STATUS[ev.status] ?? STATUS.diterima
        const Icon = s.icon
        return (
          <li key={ev.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < events.length - 1 && <span className="absolute top-9 bottom-1 left-[15px] w-px bg-line" aria-hidden="true" />}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white ring-1 ring-line">
              <Icon className="size-4" style={{ color: s.color }} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm font-semibold">
                {s.label} <span className="font-normal text-ink-2">· {formatDate(ev.created_at)}</span>
              </p>
              {ev.actor_name && <p className="text-xs text-ink-2">{ev.actor_name}</p>}
              {ev.note && <p className="mt-1 text-sm">{ev.note}</p>}
              {ev.photo_path && (
                <img
                  src={photoUrl(ev.photo_path)}
                  alt="Foto bukti penanganan"
                  loading="lazy"
                  className="mt-2 max-h-48 rounded-lg object-cover ring-1 ring-line"
                />
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function BeforeAfter({ report: r }) {
  return (
    <div className="grid grid-cols-2 gap-[2px] bg-line">
      {[
        { label: 'Sebelum', path: r.photo_path },
        { label: 'Sesudah', path: r.proof_path },
      ].map((p) => (
        <figure key={p.label} className="relative">
          <ReportPhoto path={p.path} category={r.category} alt={`Foto ${p.label.toLowerCase()} penanganan`} className="aspect-[4/3] w-full" large />
          <figcaption className="absolute top-2 left-2 rounded-full bg-abyss-900/85 px-2 py-0.5 text-xs font-semibold text-white">
            {p.label}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

function ReopenBox({ report, onDone }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await reopenReport(report.id, note)
      setOpen(false)
      await onDone()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-4 md:p-5">
      <h2 className="font-bold">Masih belum beres?</h2>
      <p className="mt-1 text-sm text-ink-2">
        Kamu ikut melaporkan atau mendukung laporan ini. Kalau perbaikannya belum tuntas, buka kembali laporannya — petugas
        akan melihatnya lagi di antrean dan kedalamannya terus bertambah.
      </p>
      {open ? (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            required
            placeholder="Apa yang belum beres? Contoh: lubangnya hanya ditutup tanah, sekarang berlubang lagi."
            className="w-full rounded-xl bg-foam p-3 text-sm ring-1 ring-line focus:bg-white focus:ring-2 focus:ring-sonar-400 focus:outline-none"
          />
          {error && <ErrorNote error={error} />}
          <div className="flex gap-2">
            <Button type="submit" variant="danger" loading={busy}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Buka kembali laporan
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Batal
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="ghost" className="mt-3" onClick={() => setOpen(true)}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Laporkan belum beres
        </Button>
      )}
    </Card>
  )
}

function MiniMap({ report: r }) {
  return (
    <MapContainer
      center={[r.lat, r.lng]}
      zoom={17}
      className="h-full w-full"
      scrollWheelZoom={false}
      dragging={!L.Browser.mobile}
      zoomControl={false}
    >
      <BaseTiles />
      <Circle
        center={[r.lat, r.lng]}
        radius={SCAN_RADIUS}
        pathOptions={{ color: '#14b8a6', weight: 1, dashArray: '4 6', fillColor: '#2dd4bf', fillOpacity: 0.05 }}
      />
      <Marker position={[r.lat, r.lng]} icon={pinIcon(r.depth_m, r.status, true)} />
    </MapContainer>
  )
}
