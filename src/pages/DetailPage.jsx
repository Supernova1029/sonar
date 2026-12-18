import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import L from 'leaflet'
import { Circle, MapContainer, Marker } from 'react-leaflet'
import { ArrowLeft, Bell, BellRing, Check, RotateCcw, SearchX, ThumbsUp, Users } from 'lucide-react'
import { fetchEvents, fetchReport, myRelations, photoUrl, reopenReport, supportReport } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { useTween } from '../lib/motion.js'
import { BaseTiles, SCAN_RADIUS, pinIcon } from '../lib/map.jsx'
import { STATUS, STATUS_FLOW, StatusBadge } from '../lib/status.jsx'
import { ZONES, depthBreakdown, formatDepth, zoneIndex } from '../lib/depth.js'
import { errorMessage, formatDate, formatDays, nf, timeAgo } from '../lib/format.js'
import { Button, EmptyState, ErrorNote, SonarLoader, inputClass, textAction } from '../components/ui.jsx'
import { setWatched, skipNext, useWatched } from '../lib/kabar.js'
import { seedCredit } from '../lib/seed-photos.js'
import { CodeChip, SimTag } from '../components/badges.jsx'
import DepthMeter from '../components/DepthMeter.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'
import ShareActions from '../components/ShareActions.jsx'

export default function DetailPage() {
  const { code } = useParams()
  const { data, error, loading, reload } = useAsync(async () => {
    const report = await fetchReport(code)
    if (!report) return { report: null }
    const [events, relations] = await Promise.all([fetchEvents(report.id), myRelations()])
    return { report, events, relation: relations.get(report.id) ?? null }
  }, [code])
  useRealtimeReports(() => reload(true))
  const label = data?.report?.category_label
  useEffect(() => {
    if (label) document.title = `${label} (${code.toUpperCase()}) · Sonar`
  }, [label, code])
  // Kedalaman sebelum warga menekan Dukung, untuk menunjukkan "+N m dari dukunganmu".
  const [boostFrom, setBoostFrom] = useState(null)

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
  const done = r.status === 'selesai'

  return (
    <Page>
      <Link to="/peta" data-reveal="up" className="inline-flex items-center gap-1.5 text-[15px] text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Peta laporan
      </Link>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-b-2 border-ink pb-6">
        <div className="min-w-0">
          <div data-reveal="up" style={{ '--d': '80ms' }} className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <CodeChip code={r.code} />
            <StatusBadge status={r.status} />
            {r.reopen_count > 0 && <StatusBadge status="dibuka_kembali" />}
            {r.is_demo && <SimTag />}
          </div>
          <h1 data-reveal="title" style={{ '--d': '120ms' }} className="mt-3 text-[40px] leading-[1.02] font-bold md:text-[56px]">
            {r.category_label}
          </h1>
          <p data-reveal="up" style={{ '--d': '220ms' }} className="mt-2 text-[16px] text-ink-2">
            Dilaporkan {timeAgo(r.created_at)} · {formatDate(r.created_at)}
          </p>
        </div>
        <div data-reveal="up" style={{ '--d': '300ms' }} className="flex flex-col items-start gap-3 sm:items-end">
          <SupportAction report={r} relation={relation} onDone={refresh} onBoost={setBoostFrom} boosted={boostFrom != null} />
          <ShareActions code={r.code} label={r.category_label} done={done} className="sm:justify-end" />
          {/* Laporan sendiri/yang didukung sudah otomatis dikabarkan; laporan lain bisa dipantau */}
          {!relation && <WatchToggle code={r.code} />}
        </div>
      </header>

      <div className="mt-8 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div data-reveal="up" style={{ '--d': '250ms' }} className="overflow-hidden rounded-lg">
            {r.proof_path && done ? (
              <BeforeAfter report={r} />
            ) : (
              <ReportPhoto
                path={r.photo_path}
                category={r.category}
                alt={`Foto ${r.category_label}`}
                className={`w-full ${r.photo_path ? 'aspect-[4/3]' : 'aspect-[5/2]'}`}
                large
              />
            )}
          </div>
          <SeedCredit path={r.photo_path} />
          {r.description && (
            <p data-reveal="up" style={{ '--d': '320ms' }} className="mt-5 max-w-[40rem] text-[18px] leading-relaxed">
              {r.description}
            </p>
          )}

          <section className="mt-12">
            <h2 data-reveal="title" className="text-[30px] leading-tight font-bold">
              Riwayat penanganan
            </h2>
            <StatusFlow status={r.status} />
            <Timeline events={events} />
            {done && (
              <p className="mt-5 text-[17px]">
                Ditangani dalam <strong>{formatDays(r.days_open)}</strong> sejak dilaporkan.
              </p>
            )}
          </section>

          {done && relation && <ReopenBox report={r} onDone={refresh} />}
        </div>

        <aside className="min-w-0 space-y-12">
          <DepthPanel report={r} boostFrom={boostFrom} />
          <section>
            <h2 data-reveal="title" className="text-[24px] leading-tight font-bold">
              Lokasi
            </h2>
            <div className="mt-3 h-60 overflow-hidden rounded-lg border border-line">
              <MiniMap report={r} />
            </div>
            <p className="mt-2 font-mono text-[13px] text-ink-2">
              {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
            </p>
          </section>
        </aside>
      </div>
    </Page>
  )
}

function Page({ children }) {
  return <div className="mx-auto w-full max-w-[1240px] px-4 py-6 md:px-6 md:py-10">{children}</div>
}

function WatchToggle({ code }) {
  const on = useWatched().includes(code)
  return (
    <button type="button" onClick={() => setWatched(code, !on)} aria-pressed={on} className={`${textAction} text-[15px]`}>
      {on ? <BellRing className="size-4 text-sonar-300" aria-hidden="true" /> : <Bell className="size-4 text-sonar-300" aria-hidden="true" />}
      {on ? 'Dipantau, kabarnya masuk ke Laporanku' : 'Pantau laporan ini'}
    </button>
  )
}

function SupportAction({ report: r, relation, onDone, onBoost, boosted = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const total = 1 + r.support_count
  const box = (icon, text) => (
    <p className={`inline-flex h-12 items-center gap-2 rounded-md border border-line px-4 text-[16px] font-semibold ${boosted ? 'pop-in' : ''}`}>
      {icon}
      {text}
    </p>
  )

  if (r.status === 'selesai') return box(<Users className="size-4 text-ink-2" aria-hidden="true" />, `${nf.format(total)} warga terdampak`)
  if (relation === 'pelapor')
    return box(<Check className="size-4 text-st-good" aria-hidden="true" />, `Laporanmu · ${nf.format(total)} warga`)
  if (relation === 'pendukung')
    return box(<Check className="size-4 text-st-good" aria-hidden="true" />, `Kamu sudah mendukung · ${nf.format(total)} warga`)

  async function support() {
    setBusy(true)
    setError(null)
    try {
      const before = Number(r.depth_m)
      await supportReport(r.id)
      await onDone()
      onBoost?.(before)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button size="lg" loading={busy} onClick={support}>
        <ThumbsUp className="size-4" aria-hidden="true" />
        Dukung · {nf.format(total)} warga
      </Button>
      {error && <p className="max-w-xs text-[14px] text-danger sm:text-right">{errorMessage(error)}</p>}
    </div>
  )
}

function DepthPanel({ report: r, boostFrom = null }) {
  const idx = zoneIndex(r.depth_m)
  const zone = ZONES[idx]
  const b = depthBreakdown(r)
  const resolved = r.status === 'selesai'
  // Angka kedalaman ikut "menyelam" bersama pelampung saat halaman dibuka.
  const shown = useTween(r.depth_m, { from: 0, duration: 1300, delay: 150 })
  const boost = boostFrom == null ? 0 : Number(r.depth_m) - boostFrom
  return (
    <section>
      <h2 className="text-[24px] leading-tight font-bold">Kedalaman laporan</h2>
      <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
        <p className="font-display text-[64px] leading-none font-bold tabular-nums">{formatDepth(shown)}</p>
        {boost >= 1 && (
          <p className="pop-in mb-1.5 inline-flex items-baseline gap-1.5 rounded-[4px] bg-sonar-400 px-2 py-1 text-abyss-950">
            <span className="font-display text-[22px] leading-none font-bold tabular-nums">+{nf.format(Math.round(boost))} m</span>
            <span className="text-[14px] font-semibold">dari dukunganmu</span>
          </p>
        )}
      </div>
      <p className="mt-2 text-[17px] font-semibold">
        {zone.name} · prioritas {ZONES.length - idx} dari {ZONES.length}
      </p>
      <p className="mt-1 text-[16px] text-ink-2">
        {resolved ? `Sempat tenggelam sedalam ini sebelum ditangani dalam ${formatDays(r.days_open)}.` : zone.desc}
      </p>
      <div className="mt-5">
        <DepthMeter depth={r.depth_m} done={resolved} />
      </div>

      <h3 data-reveal="title" className="mt-8 text-[20px] font-bold">
        Kenapa sedalam ini?
      </h3>
      <dl data-reveal="list" style={{ '--d': '150ms' }} className="mt-2 border-t border-ink text-[16px]">
        <Row label={`${resolved ? 'Lama penanganan' : 'Dibiarkan'} ${formatDays(b.days)}`} value={`${nf.format(Math.round(b.fromDays))} m`} />
        <Row label={`${nf.format(b.supports)} dukungan warga (selain pelapor)`} value={`${nf.format(Math.round(b.fromSupports))} m`} />
        <Row label="Bobot kategori (sudah termasuk)" value={`× ${String(b.weight).replace('.', ',')}`} />
        <Row label="Total kedalaman" value={formatDepth(r.depth_m)} strong />
      </dl>
      <p className="mt-3 text-[14px] text-ink-2">Rumus: bobot × (100 m × hari + 400 m × ln(1 + dukungan)).</p>
    </section>
  )
}

function Row({ label, value, strong = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 border-b border-line py-2.5 ${strong ? 'font-semibold' : ''}`}>
      <dt className={strong ? '' : 'text-ink-2'}>{label}</dt>
      <dd className="font-display text-[19px] font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function StatusFlow({ status }) {
  const current = STATUS_FLOW.indexOf(status)
  return (
    <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Tahapan status">
      {STATUS_FLOW.map((s, i) => {
        const reached = i <= current
        const Icon = STATUS[s].icon
        return (
          <li key={s} aria-current={i === current ? 'step' : undefined}>
            <span className={`block h-1.5 ${reached ? 'bg-ink' : 'bg-line'}`} aria-hidden="true" />
            <span
              className={`mt-2 flex items-center gap-1.5 text-[15px] ${
                i === current ? 'font-semibold text-ink' : reached ? 'text-ink' : 'text-ink-2'
              }`}
            >
              <Icon className="size-4 shrink-0" style={reached ? { color: STATUS[s].color } : undefined} aria-hidden="true" />
              {STATUS[s].label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Timeline({ events }) {
  if (!events?.length) return null
  return (
    <ol data-reveal="list" className="mt-6 border-t border-line">
      {events.map((ev) => {
        const s = STATUS[ev.status] ?? STATUS.diterima
        const Icon = s.icon
        return (
          <li key={ev.id} className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[170px_minmax(0,1fr)]">
            <p className="text-[14px] text-ink-2 sm:pt-0.5">{formatDate(ev.created_at)}</p>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[16px] font-semibold">
                <Icon className="size-4 shrink-0" style={{ color: s.color }} aria-hidden="true" />
                {s.label}
                {ev.actor_name && <span className="font-normal text-ink-2">· {ev.actor_name}</span>}
              </p>
              {ev.note && <p className="mt-1 text-[16px]">{ev.note}</p>}
              {ev.photo_path && (
                <img src={photoUrl(ev.photo_path)} alt="Foto bukti penanganan" loading="lazy" className="mt-3 max-h-56 rounded-md object-cover" />
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// Foto data simulasi diambil dari Wikimedia Commons: cantumkan pembuat dan lisensinya.
function SeedCredit({ path }) {
  const c = seedCredit(path)
  if (!c) return null
  const link = 'underline decoration-ink-2/40 underline-offset-2 hover:text-ink hover:decoration-ink'
  return (
    <p data-reveal="up" style={{ '--d': '300ms' }} className="mt-2 text-[13px] text-ink-2">
      Foto ilustrasi data simulasi: {c.author},{' '}
      {c.licenseUrl ? (
        <a href={c.licenseUrl} target="_blank" rel="noreferrer" className={link}>
          {c.license}
        </a>
      ) : (
        c.license
      )}
      , via{' '}
      <a href={c.page} target="_blank" rel="noreferrer" className={link}>
        Wikimedia Commons
      </a>
    </p>
  )
}

function BeforeAfter({ report: r }) {
  return (
    <div className="grid grid-cols-2 gap-[3px] bg-deep-900">
      {[
        { label: 'Sebelum', path: r.photo_path },
        { label: 'Sesudah', path: r.proof_path },
      ].map((p) => (
        <figure key={p.label} className="relative">
          <ReportPhoto path={p.path} category={r.category} alt={`Foto ${p.label.toLowerCase()} penanganan`} className="aspect-[4/3] w-full" large />
          <figcaption className="absolute top-2 left-2 rounded-[3px] bg-deep-950/85 px-1.5 py-0.5 text-[13px] font-semibold text-white">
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
      skipNext(report.id) // perubahan karena tindakan sendiri tidak perlu dikabarkan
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
    <section className="mt-12 border-t-2 border-ink pt-6">
      <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
        Masih belum beres?
      </h2>
      <p className="mt-2 max-w-[40rem] text-[16px] text-ink-2">
        Kamu ikut melaporkan atau mendukung laporan ini. Kalau perbaikannya belum tuntas, buka kembali laporannya. Petugas akan
        melihatnya lagi di antrean dan kedalamannya terus bertambah.
      </p>
      {open ? (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            required
            placeholder="Apa yang belum beres? Contoh: lubangnya hanya ditutup tanah, sekarang berlubang lagi."
            className={`${inputClass} py-2.5`}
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
        <Button variant="ghost" className="mt-4" onClick={() => setOpen(true)}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Laporkan belum beres
        </Button>
      )}
    </section>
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
        pathOptions={{ color: '#e6eff5', weight: 1, opacity: 0.55, dashArray: '5 6', fillColor: '#6fbbdc', fillOpacity: 0.1 }}
      />
      <Marker position={[r.lat, r.lng]} icon={pinIcon(r.depth_m, r.status, true)} />
    </MapContainer>
  )
}
