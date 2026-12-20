import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Bell, BellRing, Check, FileText, Link2, MessageCircle, Search, Smartphone, TriangleAlert } from 'lucide-react'
import { fetchReportsByCodes, fetchReportsByIds, myRelations } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { importWatched, markAllRead, newsText, useNews, useWatched } from '../lib/kabar.js'
import { timeAgo } from '../lib/format.js'
import { Button, EmptyState, ErrorNote, SonarLoader, inputClass, textAction } from '../components/ui.jsx'
import { enableDeviceNotifications } from '../components/Kabar.jsx'
import ReportListItem from '../components/ReportListItem.jsx'
import { needsEscalation } from '../lib/letter.js'
import { zoneOf } from '../lib/depth.js'

export default function MinePage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [code, setCode] = useState('')
  const [imported, setImported] = useState(null)
  const watchedKey = useWatched().join(',')

  // Dibuka dari tautan atau QR perangkat lain: /laporanku?pantau=SNR-AAAAA,SNR-BBBBB
  useEffect(() => {
    const raw = params.get('pantau')
    if (raw == null) return
    const codes = raw.split(',').filter(Boolean)
    setImported({ added: importWatched(codes), total: codes.length })
    setParams({}, { replace: true })
  }, [params, setParams])

  const { data, error, loading, reload } = useAsync(async () => {
    const relations = await myRelations()
    const codes = watchedKey ? watchedKey.split(',') : []
    const [own, watched] = await Promise.all([fetchReportsByIds([...relations.keys()]), fetchReportsByCodes(codes)])
    const rows = own.map((r) => ({ ...r, relation: relations.get(r.id) }))
    for (const r of watched) if (!relations.has(r.id)) rows.push({ ...r, relation: 'pantau' })
    return rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }, [watchedKey])
  useRealtimeReports(() => reload(true))

  function lookup(e) {
    e.preventDefault()
    let c = code.trim().toUpperCase().replace(/\s+/g, '')
    if (!c) return
    if (/^[A-Z0-9]{5}$/.test(c)) c = `SNR-${c}`
    navigate(`/laporan/${c}`)
  }

  const rows = data ?? []
  const byRelation = (rel) => rows.filter((r) => r.relation === rel)

  return (
    <div className="mx-auto w-full max-w-[880px] px-4 py-8 md:px-6 md:py-12">
      <h1 data-reveal="title" className="text-[40px] leading-[1.02] font-bold md:text-[52px]">
        Laporanku
      </h1>
      <p data-reveal="up" style={{ '--d': '150ms' }} className="mt-2 text-[17px] text-ink-2">
        Laporan yang kamu kirim, dukung, atau pantau dari perangkat ini, lengkap dengan kabar statusnya.
      </p>

      {imported && (
        <p className="rise-in mt-6 flex items-start gap-2.5 rounded-md border border-line bg-deep-800 p-3 text-[15px]">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-sonar-300" aria-hidden="true" />
          {imported.added
            ? `${imported.added} laporan dari perangkat lain sekarang dipantau di sini. Kabar statusnya akan muncul di halaman ini.`
            : 'Semua laporan dari tautan itu sudah ada di Laporanku.'}
        </p>
      )}

      <form
        onSubmit={lookup}
        data-reveal="up"
        style={{ '--d': '250ms' }}
        className="mt-8 flex flex-col gap-3 border-y-2 border-ink py-5 sm:flex-row sm:items-end"
      >
        <label className="flex-1">
          <span className="text-[15px] font-semibold">Lacak laporan dengan kode</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="SNR-7K2QP"
            autoCapitalize="characters"
            className={`${inputClass} mt-2 h-11 font-mono uppercase`}
          />
        </label>
        <Button type="submit" variant="ink" className="h-11">
          <Search className="size-4" aria-hidden="true" />
          Lacak
        </Button>
      </form>

      {loading ? (
        <SonarLoader />
      ) : error ? (
        <ErrorNote className="mt-6" error={error} onRetry={() => reload()} />
      ) : !rows.length ? (
        <EmptyState
          icon={FileText}
          title="Belum ada laporan dari perangkat ini"
          text="Laporan yang kamu kirim, dukung, atau pantau tersimpan di browser ini. Simpan kode lacak agar bisa dipantau dari perangkat lain."
          action={<Button to="/lapor">Laporkan kerusakan</Button>}
        />
      ) : (
        <>
          <NewsSection />
          <div className="mt-12 space-y-12">
            <Section title="Laporan yang kamu kirim" rows={byRelation('pelapor')} />
            <Section title="Laporan yang kamu dukung" rows={byRelation('pendukung')} />
            <Section title="Laporan yang kamu pantau" rows={byRelation('pantau')} />
          </div>
          <OtherDevice codes={rows.map((r) => r.code)} />
        </>
      )}
    </div>
  )
}

function Section({ title, rows }) {
  if (!rows.length) return null
  return (
    <section>
      <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
        {title} <span className="font-medium text-ink-2">{rows.length}</span>
      </h2>
      <ul data-reveal="list" className="mt-3 divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r.id}>
            <ReportListItem report={r} />
            {needsEscalation(r) && <EscalationHint report={r} />}
          </li>
        ))}
      </ul>
    </section>
  )
}

// Pengingat: laporan yang sudah tenggelam ke zona dalam bisa dibawa ke saluran resmi lewat surat aduan.
function EscalationHint({ report: r }) {
  return (
    <p className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 px-2 pb-3 text-[14px] text-ink-2">
      <span className="inline-flex items-center gap-1.5">
        <TriangleAlert className="size-4 text-st-warn" aria-hidden="true" />
        {Math.floor(Number(r.days_open) || 0)} hari belum selesai, sudah di {zoneOf(r.depth_m).name}
      </span>
      <Link to={`/laporan/${r.code}#surat-aduan`} className={`${textAction} text-ink`}>
        Siapkan surat aduan
      </Link>
    </p>
  )
}

/* ---------- Kabar status ---------- */

function NewsSection() {
  const news = useNews()
  // Kabar yang belum dibaca diberi titik oranye selama halaman ini terbuka, lalu ditandai sudah dibaca.
  const [fresh, setFresh] = useState(() => new Set())
  useEffect(() => {
    const unread = news.filter((k) => !k.read).map((k) => k.id)
    if (!unread.length) return
    setFresh((s) => new Set([...s, ...unread]))
    markAllRead()
  }, [news])

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
          Kabar status
        </h2>
        <DeviceNotifications />
      </div>
      {news.length ? (
        <ul data-reveal="list" className="mt-3 divide-y divide-line border-y border-line">
          {news.slice(0, 6).map((k) => (
            <li key={k.id}>
              <Link to={`/laporan/${k.code}`} className="flex items-start gap-3 px-2 py-3 transition-colors hover:bg-foam">
                <span
                  className={`mt-2 size-2 shrink-0 rounded-full ${fresh.has(k.id) ? 'bg-sonar-400' : 'bg-line'}`}
                  aria-label={fresh.has(k.id) ? 'baru' : undefined}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold">
                    {k.label} <span className="font-mono text-[13px] font-medium whitespace-nowrap text-ink-2">{k.code}</span>
                  </span>
                  <span className="block text-[15px] text-ink-2">{newsText(k)}</span>
                </span>
                <span className="shrink-0 pt-0.5 text-[13px] text-ink-2">{timeAgo(k.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 max-w-[40rem] text-[15px] text-ink-2">
          Belum ada kabar. Saat petugas mengubah status laporan di bawah, atau warga lain mendukung laporanmu, kabarnya muncul di
          sini dan di pojok layar.
        </p>
      )}
    </section>
  )
}

function DeviceNotifications() {
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'unsupported'))
  if (perm === 'unsupported') return null
  if (perm === 'granted')
    return (
      <p className="flex items-center gap-1.5 text-[14px] text-ink-2">
        <BellRing className="size-4 text-sonar-300" aria-hidden="true" />
        Notifikasi perangkat aktif selama Sonar terbuka di salah satu tab
      </p>
    )
  if (perm === 'denied') return <p className="text-[14px] text-ink-2">Notifikasi perangkat diblokir di pengaturan browser</p>
  return (
    <button type="button" onClick={async () => setPerm(await enableDeviceNotifications())} className={`${textAction} text-[15px]`}>
      <Bell className="size-4 text-sonar-300" aria-hidden="true" />
      Aktifkan notifikasi perangkat
    </button>
  )
}

/* ---------- Pindah ke HP lain, tanpa akun ---------- */

function OtherDevice({ codes }) {
  const [svg, setSvg] = useState(null)
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/laporanku?pantau=${codes.join(',')}`

  // Pustaka QR baru dimuat di sini, jadi tidak membebani halaman lain.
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

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard tidak tersedia: abaikan */
    }
  }

  return (
    <section className="mt-14 border-t-2 border-ink pt-6">
      <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
        Pantau dari HP lain
      </h2>
      <p data-reveal="up" style={{ '--d': '100ms' }} className="mt-2 max-w-[40rem] text-[16px] text-ink-2">
        Tanpa akun. Pindai kode QR ini dengan kamera HP lain, atau kirim tautannya. {codes.length} laporan di atas ikut dipantau di
        sana, lengkap dengan kabar statusnya.
      </p>
      <div data-reveal="up" style={{ '--d': '180ms' }} className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-5">
        <div className="size-40 shrink-0 rounded-md bg-white p-2" role="img" aria-label="Kode QR tautan Laporanku">
          {svg && <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />}
        </div>
        <div className="flex flex-col items-start gap-3 text-[15px]">
          <button type="button" onClick={copy} className={textAction}>
            {copied ? <Check className="size-4 text-st-good" aria-hidden="true" /> : <Link2 className="size-4 text-sonar-300" aria-hidden="true" />}
            <span aria-live="polite">{copied ? 'Tautan disalin' : 'Salin tautan'}</span>
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Laporanku di Sonar: ${url}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={textAction}
          >
            <MessageCircle className="size-4 text-sonar-300" aria-hidden="true" />
            Kirim tautan lewat WhatsApp
          </a>
        </div>
      </div>
      <p className="mt-4 max-w-[40rem] text-[14px] text-ink-2">
        Di HP lain laporan ini hanya dipantau. Membuka kembali laporan tetap dari perangkat yang dipakai untuk melapor atau
        mendukung.
      </p>
    </section>
  )
}
