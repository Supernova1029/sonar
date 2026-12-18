import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Camera, CircleCheck, FileSpreadsheet, KeyRound, LogOut, Users, Wrench, X } from 'lucide-react'
import { getOfficerClient } from '../lib/supabase.js'
import { checkOfficer, fetchFeed, updateStatus, uploadPhoto } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { compressPhoto } from '../lib/image.js'
import { datedName, toCsv } from '../lib/opendata.js'
import { saveBlob } from '../lib/download.js'
import { formatDays, nf, timeAgo } from '../lib/format.js'
import { DEMO_OFFICER } from '../config.js'
import { Button, EmptyState, ErrorNote, SonarLoader, inputClass } from '../components/ui.jsx'
import { ZoneBadge } from '../components/badges.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'

const officer = getOfficerClient()

export default function OfficerPage() {
  // checking | guest | officer | not-officer
  const [state, setState] = useState({ status: 'checking', email: null })

  useEffect(() => {
    let active = true
    async function evaluate(session) {
      if (!session || session.user.is_anonymous) {
        if (active) setState({ status: 'guest', email: null })
        return
      }
      const ok = await checkOfficer(officer)
      if (active) setState({ status: ok ? 'officer' : 'not-officer', email: session.user.email })
    }
    officer.auth.getSession().then(({ data }) => evaluate(data.session))
    // Jangan memanggil Supabase langsung di dalam callback auth (bisa deadlock): tunda sejenak.
    const { data: sub } = officer.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => evaluate(session), 0)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  if (state.status === 'checking') return <SonarLoader label="Memeriksa akses petugas…" />
  if (state.status === 'officer') return <Dashboard email={state.email} />
  return <LoginForm notOfficer={state.status === 'not-officer'} />
}

/* ---------- Login ---------- */

function LoginForm({ notOfficer }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error: err } = await officer.auth.signInWithPassword({ email: email.trim(), password })
    if (err) setError(err)
    setBusy(false)
  }

  return (
    <div className="mx-auto w-full max-w-[480px] px-4 py-12 md:py-16">
      <div>
        <h1 data-reveal="title" className="text-[44px] leading-[1.02] font-bold">
          Masuk petugas
        </h1>
        <p data-reveal="up" style={{ '--d': '150ms' }} className="mt-2 text-[17px] text-ink-2">
          Untuk petugas yang memperbarui status penanganan laporan warga.
        </p>

        {notOfficer && (
          <div className="rise-in mt-5 rounded-md bg-st-warn/15 p-3 text-[15px] text-[#f3c55a]">
            Akun ini bukan akun petugas.{' '}
            <button type="button" className="font-semibold underline" onClick={() => officer.auth.signOut({ scope: 'local' })}>
              Keluar
            </button>
          </div>
        )}

        <form onSubmit={submit} data-reveal="up" style={{ '--d': '250ms' }} className="mt-8 space-y-4">
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" />
          <Field label="Kata sandi" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
          {error && <ErrorNote error={error} />}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Masuk
          </Button>
        </form>

        <div data-reveal="up" style={{ '--d': '350ms' }} className="mt-8 rounded-md border border-dashed border-ink/30 p-4 text-[15px]">
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="size-4 text-ink" aria-hidden="true" />
            Akun demo untuk juri
          </p>
          <p className="mt-1.5 font-mono text-[13px] text-ink-2">
            {DEMO_OFFICER.email}
            <br />
            {DEMO_OFFICER.password}
          </p>
          <Button
            size="sm"
            variant="ghost"
            className="mt-3"
            onClick={() => {
              setEmail(DEMO_OFFICER.email)
              setPassword(DEMO_OFFICER.password)
            }}
          >
            Isi otomatis
          </Button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, ...props }) {
  return (
    <label className="block">
      <span className="text-[15px] font-semibold">{label}</span>
      <input
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} mt-1.5 h-11`}
        {...props}
      />
    </label>
  )
}

/* ---------- Dasbor antrean ---------- */

const TABS = [
  { id: 'diterima', label: 'Belum ditangani' },
  { id: 'diproses', label: 'Diproses' },
  { id: 'selesai', label: 'Selesai' },
]

function Dashboard({ email }) {
  const { data, error, loading, reload } = useAsync(fetchFeed, [])
  useRealtimeReports(() => reload(true))
  const [tab, setTab] = useState('diterima')
  const [action, setAction] = useState(null) // { report, status }

  const counts = useMemo(() => {
    const c = { diterima: 0, diproses: 0, selesai: 0 }
    for (const r of data ?? []) c[r.status] = (c[r.status] ?? 0) + 1
    return c
  }, [data])

  const rows = useMemo(() => {
    const list = (data ?? []).filter((r) => r.status === tab)
    if (tab === 'selesai') return list.sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at))
    return list.sort((a, b) => b.depth_m - a.depth_m)
  }, [data, tab])

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-8 md:px-6 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 data-reveal="title" className="text-[40px] leading-[1.02] font-bold md:text-[52px]">
            Antrean penanganan
          </h1>
          <p data-reveal="up" style={{ '--d': '150ms' }} className="mt-2 max-w-2xl text-[17px] text-ink-2">
            Diurutkan dari laporan paling dalam: yang paling lama dibiarkan dan paling banyak didukung warga ada di atas.
          </p>
        </div>
        <div data-reveal="up" style={{ '--d': '220ms' }} className="flex items-center gap-3">
          <span className="hidden text-[14px] text-ink-2 sm:inline">{email}</span>
          <Button size="sm" variant="ghost" onClick={() => officer.auth.signOut({ scope: 'local' })}>
            <LogOut className="size-4" aria-hidden="true" />
            Keluar
          </Button>
        </div>
      </header>

      <div data-reveal="up" style={{ '--d': '280ms' }} className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex max-w-full overflow-x-auto rounded-md border border-ink/25 p-0.5" role="group" aria-label="Status laporan">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`h-9 rounded-[4px] px-3.5 text-[15px] font-semibold whitespace-nowrap transition-colors ${
                tab === t.id ? 'bg-ink text-deep-900' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {t.label} <span className="ml-1 tabular-nums opacity-70">{nf.format(counts[t.id] ?? 0)}</span>
            </button>
          ))}
        </div>
        {/* Antrean tahap ini sebagai CSV, berurutan seperti di layar (untuk rapat atau rekap mingguan). */}
        <Button
          size="sm"
          variant="ghost"
          disabled={!rows.length}
          onClick={() => saveBlob(toCsv(rows, { ranked: tab !== 'selesai' }), datedName(`sonar-antrean-${tab}`, 'csv'))}
        >
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Unduh CSV
        </Button>
      </div>

      <div data-reveal="up" style={{ '--d': '340ms' }} className="mt-5 border-t-2 border-ink">
        {loading ? (
          <SonarLoader />
        ) : error ? (
          <div className="p-4">
            <ErrorNote error={error} onRetry={() => reload()} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={CircleCheck} title="Antrean kosong" text="Tidak ada laporan di tahap ini." />
        ) : (
          // Ganti tab = daftar baru naik bergantian, paling dalam lebih dulu.
          <ul key={tab} data-reveal="list">
            {rows.map((r) => (
              <QueueRow key={r.id} report={r} onAction={(status) => setAction({ report: r, status })} />
            ))}
          </ul>
        )}
      </div>

      {action && (
        <ActionModal
          report={action.report}
          status={action.status}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null)
            reload(true)
          }}
        />
      )}
    </div>
  )
}

function QueueRow({ report: r, onAction }) {
  return (
    <li className="flex flex-col gap-3 border-b border-line py-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 gap-3">
        <ReportPhoto path={r.thumb_path || r.photo_path} category={r.category} className="size-14 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <Link to={`/laporan/${r.code}`} className="block truncate text-[16px] font-semibold hover:underline">
            {r.category_label}
          </Link>
          <p className="line-clamp-1 text-[14px] text-ink-2">{r.description || 'Tanpa keterangan'}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-2">
            <span className="font-mono">{r.code}</span>
            {r.status !== 'selesai' && <ZoneBadge depth={r.depth_m} />}
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden="true" />
              {1 + r.support_count}
            </span>
            <span>{r.status === 'selesai' ? `selesai dalam ${formatDays(r.days_open)}` : `masuk ${timeAgo(r.created_at)}`}</span>
            {r.reopen_count > 0 && <span className="font-semibold text-sonar-300">dibuka kembali ×{r.reopen_count}</span>}
          </div>
        </div>
      </div>
      <div className="flex gap-2 sm:shrink-0">
        {r.status === 'diterima' && (
          <Button size="sm" variant="ghost" onClick={() => onAction('diproses')}>
            <Wrench className="size-4" aria-hidden="true" />
            Proses
          </Button>
        )}
        {r.status !== 'selesai' && (
          <Button size="sm" variant="ink" onClick={() => onAction('selesai')}>
            <CircleCheck className="size-4" aria-hidden="true" />
            Tandai selesai
          </Button>
        )}
      </div>
    </li>
  )
}

function ActionModal({ report, status, onClose, onDone }) {
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const finishing = status === 'selesai'

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  useEffect(() => {
    if (!photo) {
      setPreview(null)
      return
    }
    const u = URL.createObjectURL(photo)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [photo])

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      let proofPath = null
      if (finishing) {
        if (!photo) throw new Error('Foto bukti penanganan wajib diunggah.')
        const { full } = await compressPhoto(photo)
        proofPath = await uploadPhoto(full, 'bukti', officer)
      }
      await updateStatus(report.id, status, note, proofPath, officer)
      onDone()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fade-in fixed inset-0 z-[2000] flex items-end justify-center bg-deep-950/75 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-title"
    >
      <form onSubmit={submit} className="rise-in w-full max-w-lg rounded-t-lg bg-deep-850 p-5 sm:rounded-lg md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="action-title" className="text-[30px] leading-tight font-bold">
              {finishing ? 'Tandai selesai' : 'Mulai proses'}
            </h2>
            <p className="text-[15px] text-ink-2">
              {report.category_label} · <span className="font-mono">{report.code}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-ink-2 hover:bg-foam" aria-label="Tutup">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {finishing && (
          <div className="mt-4">
            <span className="text-[15px] font-semibold">
              Foto bukti penanganan <span className="text-danger">*</span>
            </span>
            {preview ? (
              <div className="relative mt-2 overflow-hidden rounded-md">
                <img src={preview} alt="Pratinjau foto bukti" className="max-h-56 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="absolute top-2 right-2 rounded-[4px] bg-deep-950/80 p-1.5 text-white"
                  aria-label="Hapus foto"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-ink/25 bg-deep-850 px-4 py-6 text-[15px] text-ink-2 hover:border-ink">
                <Camera className="size-5 text-ink" aria-hidden="true" />
                Ambil atau pilih foto sesudah perbaikan
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
            )}
            <p className="mt-1.5 text-[13px] text-ink-2">Foto ini tampil ke publik sebagai bukti, berdampingan dengan foto laporan warga.</p>
          </div>
        )}

        <label className="mt-4 block">
          <span className="text-[15px] font-semibold">
            Catatan untuk warga <span className="font-normal text-ink-2">(opsional)</span>
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={finishing ? 'Contoh: lubang sudah ditambal aspal panas.' : 'Contoh: tim dijadwalkan ke lokasi besok pagi.'}
            className={`${inputClass} mt-1.5 py-2.5`}
          />
        </label>

        {error && <ErrorNote className="mt-3" error={error} />}

        <div className="mt-4 flex gap-2">
          <Button type="submit" className="flex-1" loading={busy} disabled={finishing && !photo}>
            {finishing ? 'Simpan sebagai selesai' : 'Ubah ke Diproses'}
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Batal
          </Button>
        </div>
      </form>
    </div>
  )
}
