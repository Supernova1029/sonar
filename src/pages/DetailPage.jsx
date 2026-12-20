import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import L from 'leaflet'
import { Circle, MapContainer, Marker } from 'react-leaflet'
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Mail,
  Printer,
  RotateCcw,
  ScanLine,
  SearchX,
  ThumbsUp,
  Users,
} from 'lucide-react'
import {
  fetchEvents,
  fetchQueuePosition,
  fetchReport,
  myRelations,
  photoUrl,
  reopenReport,
  sonarScan,
  supportReport,
} from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { useTween } from '../lib/motion.js'
import { BaseTiles, SCAN_RADIUS, pinIcon } from '../lib/map.jsx'
import { STATUS, STATUS_FLOW, StatusBadge } from '../lib/status.jsx'
import { DAY_METERS, ZONES, depthBreakdown, formatDepth, zoneIndex, zoneOf } from '../lib/depth.js'
import { buildLetter, needsEscalation, printLetter } from '../lib/letter.js'
import { errorMessage, formatDate, formatDays, formatDistance, nf, timeAgo } from '../lib/format.js'
import { Button, EmptyState, ErrorNote, SonarLoader, inputClass, textAction } from '../components/ui.jsx'
import { setWatched, skipNext, useWatched } from '../lib/kabar.js'
import { seedCredit } from '../lib/seed-photos.js'
import { CodeChip, SimTag, ZoneBadge } from '../components/badges.jsx'
import DepthMeter from '../components/DepthMeter.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'
import ShareActions from '../components/ShareActions.jsx'
import StoryButton from '../components/StoryButton.jsx'
import Dictate from '../components/Dictate.jsx'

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
  // Dibuka dari kode QR poster yang ditempel di lokasi kerusakan.
  const fromPoster = new URLSearchParams(useLocation().search).get('dari') === 'poster'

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

      {fromPoster && <PosterArrival report={r} relation={relation} />}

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
          <ShareActions code={r.code} label={r.category_label} done={done} className="sm:justify-end">
            <StoryButton report={r} />
          </ShareActions>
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
          <SeedCredit path={r.photo_path} which={r.proof_path && done ? 'sebelum' : null} />
          {r.proof_path && done && <SeedCredit path={r.proof_path} which="sesudah" />}
          {done && !r.proof_path && (
            <p className="mt-2 text-[14px] text-ink-2">
              {r.is_demo
                ? 'Data simulasi: ditandai selesai tanpa foto bukti. Laporan nyata hanya bisa diselesaikan petugas dengan foto sesudah perbaikan.'
                : 'Foto bukti perbaikan belum tersedia.'}
            </p>
          )}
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

          {!done && <PosterSection report={r} />}
          {needsEscalation(r) && <EscalationSection report={r} />}
          {done && relation && <ReopenBox report={r} onDone={refresh} />}
        </div>

        <aside className="min-w-0 space-y-12">
          <DepthPanel report={r} boostFrom={boostFrom} />
          <LocationSection report={r} />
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
      {!resolved && <QueueFacts report={r} zoneIdx={idx} />}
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

// Posisi di antrean petugas dan kapan laporan ini masuk zona berikutnya bila belum juga selesai.
function QueueFacts({ report: r, zoneIdx }) {
  const { data, error } = useAsync(() => fetchQueuePosition(r), [r.id, r.status, r.support_count])
  const perDay = Number(r.weight ?? 1) * DAY_METERS
  const next = ZONES[zoneIdx + 1]
  const daysToNext = next ? Math.max(0, (next.min - Number(r.depth_m)) / perDay) : null
  const big = 'mt-1.5 font-display text-[30px] leading-none font-bold tabular-nums'
  const small = 'text-[17px] font-semibold text-ink-2'
  return (
    <div className="mt-5">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line">
        <div className="flex flex-col-reverse justify-end bg-deep-900 p-3.5">
          <dt className="mt-auto pt-1 text-[14px] text-ink-2">di antrean petugas</dt>
          <dd className={big}>
            {data ? (
              <>
                ke-{nf.format(data.rank)} <span className={small}>dari {nf.format(data.total)}</span>
              </>
            ) : error ? (
              '—'
            ) : (
              <span className="text-ink-2">…</span>
            )}
          </dd>
        </div>
        <div className="flex flex-col-reverse justify-end bg-deep-900 p-3.5">
          <dt className="mt-auto pt-1 text-[14px] text-ink-2">{next ? `lagi masuk ${next.name}` : 'tenggelam per hari'}</dt>
          <dd className={big}>{next ? formatDays(daysToNext) : `+${nf.format(perDay)} m`}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[14px] text-ink-2">
        Antrean diurutkan dari laporan paling dalam. Selama belum selesai, laporan ini tenggelam {nf.format(perDay)} m per hari.
      </p>
    </div>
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
function SeedCredit({ path, which = null }) {
  const c = seedCredit(path)
  if (!c) return null
  const link = 'underline decoration-ink-2/40 underline-offset-2 hover:text-ink hover:decoration-ink'
  return (
    <p data-reveal="up" style={{ '--d': '300ms' }} className="mt-2 text-[13px] text-ink-2">
      Foto ilustrasi data simulasi{which ? ` (${which})` : ''}: {c.author},{' '}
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
          <div className="flex justify-end">
            <Dictate onText={(t) => setNote((n) => (n.trim() ? `${n.trimEnd()} ${t}` : t).slice(0, 500))} />
          </div>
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

// Lokasi, ditambah laporan aktif lain di sekitarnya (radius pemindaian Sonar yang sama).
function LocationSection({ report: r }) {
  const { data } = useAsync(() => sonarScan(r.lat, r.lng, SCAN_RADIUS), [r.id, r.lat, r.lng])
  const others = (data ?? []).filter((o) => o.id !== r.id)
  return (
    <section>
      <h2 data-reveal="title" className="text-[24px] leading-tight font-bold">
        Lokasi
      </h2>
      <div className="mt-3 h-60 overflow-hidden rounded-lg border border-line">
        <MiniMap report={r} others={others} />
      </div>
      <p className="mt-2 font-mono text-[13px] text-ink-2">
        {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
      </p>
      {data && (
        <div className="mt-6">
          <h3 className="text-[19px] font-bold">Laporan aktif lain dalam {SCAN_RADIUS} m</h3>
          {others.length === 0 ? (
            <p className="mt-1 text-[15px] text-ink-2">
              {r.status === 'selesai'
                ? 'Tidak ada. Di sekitar titik ini tidak ada laporan yang belum selesai.'
                : 'Tidak ada. Di titik ini hanya laporan ini yang belum selesai.'}
            </p>
          ) : (
            <ul className="mt-2 border-t border-line">
              {others.slice(0, 4).map((o) => (
                <li key={o.id}>
                  <Link
                    to={`/laporan/${o.code}`}
                    className="flex items-center justify-between gap-3 border-b border-line py-2.5 transition-colors hover:bg-foam"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold">{o.category_label}</span>
                      <span className="block text-[13px] text-ink-2">
                        {formatDistance(o.distance_m)} dari sini · {nf.format(1 + o.support_count)} warga
                      </span>
                    </span>
                    <ZoneBadge depth={o.depth_m} className="shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

// Warga datang dari memindai poster di lokasi: jelaskan apa yang bisa dilakukan di sini.
function PosterArrival({ report: r, relation }) {
  const text =
    r.status === 'selesai'
      ? 'Kerusakan di poster ini sudah selesai ditangani. Foto buktinya ada di bawah.'
      : relation
        ? 'Kamu sudah terhubung dengan laporan ini. Kabar statusnya masuk ke Laporanku.'
        : 'Terdampak juga? Tekan Dukung. Tidak perlu membuat laporan baru untuk kerusakan yang sama.'
  return (
    <p className="rise-in mt-4 flex gap-3 rounded-md border border-sonar-400/50 bg-sonar-400/10 p-4 text-[16px]">
      <ScanLine className="mt-0.5 size-5 shrink-0 text-sonar-300" aria-hidden="true" />
      <span>
        <b>Kamu memindai poster di lokasi.</b> {text}
      </span>
    </p>
  )
}

// Poster QR untuk ditempel di dekat kerusakan, supaya warga yang lewat mendukung laporan yang sama.
/* ---------- Surat aduan: untuk laporan yang sudah tenggelam ke zona dalam ---------- */

function EscalationSection({ report: r }) {
  const { hash } = useLocation()
  const fromLink = hash === '#surat-aduan'
  const [open, setOpen] = useState(fromLink)
  const [name, setName] = useState('')
  const [place, setPlace] = useState('')
  const [edited, setEdited] = useState(null) // teks yang diubah warga; null = ikuti isian di atas
  const [copied, setCopied] = useState(false)
  const ref = useRef(null)
  const url = `${window.location.origin}/laporan/${r.code}`
  const letter = edited ?? buildLetter(r, { name, place, url })
  const subject = `Pengaduan kerusakan fasilitas umum: ${r.category_label} (${r.code})`

  // Dibuka dari pengingat di Laporanku (/laporan/KODE#surat-aduan): langsung gulir ke sini.
  useEffect(() => {
    if (fromLink) ref.current?.scrollIntoView({ block: 'start' })
  }, [fromLink])

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard tidak tersedia */
    }
  }

  return (
    <section ref={ref} id="surat-aduan" className="mt-12 scroll-mt-24 border-t-2 border-ink pt-6">
      <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
        Bawa ke saluran resmi
      </h2>
      <p data-reveal="up" style={{ '--d': '100ms' }} className="mt-2 max-w-[40rem] text-[16px] text-ink-2">
        Laporan ini sudah di {zoneOf(r.depth_m).name} dan {nf.format(Math.floor(Number(r.days_open) || 0))} hari belum selesai.
        Sonar bisa menyiapkan surat aduan berisi data laporan ini, untuk kamu kirim lewat LAPOR! (kanal aduan pemerintah),
        surel ke instansi, atau dicetak dan diantar.
      </p>
      {!open ? (
        <Button variant="ghost" className="mt-4" aria-expanded="false" aria-controls="surat-isi" onClick={() => setOpen(true)}>
          <FileText className="size-4" aria-hidden="true" />
          Siapkan surat aduan
        </Button>
      ) : (
        <div id="surat-isi" className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[15px] font-semibold">Namamu (opsional)</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 80))}
                disabled={edited != null}
                autoComplete="name"
                className={`${inputClass} mt-1 h-11`}
              />
            </label>
            <label className="block">
              <span className="text-[15px] font-semibold">Patokan lokasi (opsional)</span>
              <input
                value={place}
                onChange={(e) => setPlace(e.target.value.slice(0, 120))}
                disabled={edited != null}
                placeholder="mis. depan Masjid Al-Ikhlas"
                className={`${inputClass} mt-1 h-11`}
              />
            </label>
          </div>
          <p className="text-[14px] text-ink-2">Nama dan patokan hanya dipakai di surat ini, tidak dikirim ke Sonar.</p>
          <label className="block">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-semibold">Isi surat</span>
              {edited != null && (
                <button type="button" onClick={() => setEdited(null)} className={`${textAction} text-[14px]`}>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Susun ulang dari data laporan
                </button>
              )}
            </span>
            <textarea
              value={letter}
              onChange={(e) => setEdited(e.target.value)}
              rows={14}
              spellCheck={false}
              className={`${inputClass} mt-1 py-2.5 leading-relaxed`}
            />
          </label>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button variant="ghost" onClick={copy}>
              {copied ? <Check className="size-4 text-st-good" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              <span aria-live="polite">{copied ? 'Surat disalin' : 'Salin surat'}</span>
            </Button>
            <Button variant="ghost" onClick={() => printLetter(letter)}>
              <Printer className="size-4" aria-hidden="true" />
              Cetak / simpan PDF
            </Button>
            <a href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(letter)}`} className={textAction}>
              <Mail className="size-4 text-sonar-300" aria-hidden="true" />
              Kirim lewat surel
            </a>
            <a href="https://www.lapor.go.id" target="_blank" rel="noopener noreferrer" className={textAction}>
              <ExternalLink className="size-4 text-sonar-300" aria-hidden="true" />
              Buka LAPOR!
            </a>
          </div>
          <p className="text-[14px] text-ink-2">
            Di LAPOR!, salin surat ini lalu tempel di kolom isi laporan. Sonar tidak mengirim apa pun atas namamu.
          </p>
        </div>
      )}
    </section>
  )
}

function PosterSection({ report: r }) {
  const url = `${window.location.origin}/laporan/${r.code}?dari=poster`
  const [svg, setSvg] = useState(null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    import('qrcode')
      .then(({ default: QR }) =>
        QR.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#050d13', light: '#ffffff' } }),
      )
      .then((s) => alive && setSvg(s))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [url])

  async function run(kind) {
    setBusy(kind)
    setError(null)
    try {
      const { makePoster, printBlob, saveBlob } = await import('../lib/poster.js')
      const blob = await makePoster({ code: r.code, label: r.category_label, url })
      if (kind === 'unduh') saveBlob(blob, `poster-sonar-${r.code}.png`)
      else await printBlob(blob)
    } catch (e) {
      setError(e)
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mt-12 border-t-2 border-ink pt-6">
      <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
        Tempel di lokasi
      </h2>
      <p data-reveal="up" style={{ '--d': '100ms' }} className="mt-2 max-w-[40rem] text-[16px] text-ink-2">
        Cetak poster berkode QR ini dan tempel di dekat kerusakan. Warga yang lewat cukup memindainya untuk mendukung laporan
        ini, jadi tidak ada laporan dobel.
      </p>
      <div data-reveal="up" style={{ '--d': '180ms' }} className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-5">
        <div className="size-36 shrink-0 rounded-md bg-white p-2" role="img" aria-label={`Kode QR laporan ${r.code}`}>
          {svg && <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />}
        </div>
        <div className="flex flex-col items-start gap-2.5">
          <Button variant="ghost" loading={busy === 'unduh'} disabled={busy != null} onClick={() => run('unduh')}>
            {busy !== 'unduh' && <Download className="size-4" aria-hidden="true" />}
            Unduh poster (PNG)
          </Button>
          <Button variant="ghost" loading={busy === 'cetak'} disabled={busy != null} onClick={() => run('cetak')}>
            {busy !== 'cetak' && <Printer className="size-4" aria-hidden="true" />}
            Cetak poster A4
          </Button>
          {error && <p className="text-[14px] text-danger">{errorMessage(error)}</p>}
        </div>
      </div>
    </section>
  )
}

function MiniMap({ report: r, others = [] }) {
  const navigate = useNavigate()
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
      {others.map((o) => (
        <Marker
          key={o.id}
          position={[o.lat, o.lng]}
          icon={pinIcon(o.depth_m, o.status)}
          title={`${o.category_label} (${o.code})`}
          eventHandlers={{ click: () => navigate(`/laporan/${o.code}`) }}
        />
      ))}
      <Marker position={[r.lat, r.lng]} icon={pinIcon(r.depth_m, r.status, true)} title="Lokasi laporan ini" zIndexOffset={1000} />
    </MapContainer>
  )
}
