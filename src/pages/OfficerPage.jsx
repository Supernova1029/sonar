import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Camera, CircleCheck, KeyRound, LogOut, ShieldCheck, Users, Wrench, X } from 'lucide-react'
import { getOfficerClient } from '../lib/supabase.js'
import { checkOfficer, fetchFeed, updateStatus, uploadPhoto } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { compressPhoto } from '../lib/image.js'
import { CategoryIcon } from '../lib/categories.jsx'
import { zoneOf } from '../lib/depth.js'
import { formatDays, nf, timeAgo } from '../lib/format.js'
import { DEMO_OFFICER } from '../config.js'
import { Button, Card, EmptyState, ErrorNote, SonarLoader } from '../components/ui.jsx'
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
    <div className="mx-auto w-full max-w-md px-4 py-10">
      <Card className="p-6">
        <span className="grid size-11 place-items-center rounded-xl bg-abyss-900 text-sonar-300">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold">Masuk petugas</h1>
        <p className="mt-1 text-sm text-ink-2">Untuk petugas yang memperbarui status penanganan laporan warga.</p>

        {notOfficer && (
          <div className="mt-4 rounded-xl bg-[#fff6dc] p-3 text-sm text-[#7a5300]">
            Akun ini bukan akun petugas.{' '}
            <button type="button" className="font-semibold underline" onClick={() => officer.auth.signOut({ scope: 'local' })}>
              Keluar
            </button>
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-3">
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" />
          <Field label="Kata sandi" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
          {error && <ErrorNote error={error} />}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Masuk
          </Button>
        </form>

        <div className="mt-5 rounded-xl bg-foam p-4 text-sm ring-1 ring-line">
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="size-4 text-sonar-700" aria-hidden="true" />
            Akun demo untuk juri
          </p>
          <p className="mt-1 font-mono text-xs text-ink-2">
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
      </Card>
    </div>
  )
}

function Field({ label, value, onChange, ...props }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <input
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 h-11 w-full rounded-xl bg-foam px-3 text-sm ring-1 ring-line focus:bg-white focus:ring-2 focus:ring-sonar-400 focus:outline-none"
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
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.14em] text-sonar-700 uppercase">Dasbor petugas</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">Antrean penanganan</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            Diurutkan dari laporan paling dalam — yang paling lama dibiarkan dan paling banyak didukung warga ada di atas.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-ink-2 sm:inline">{email}</span>
          <Button size="sm" variant="ghost" onClick={() => officer.auth.signOut({ scope: 'local' })}>
            <LogOut className="size-4" aria-hidden="true" />
            Keluar
          </Button>
        </div>
      </header>

      <div className="mt-5 flex gap-1.5 overflow-x-auto" role="group" aria-label="Status laporan">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap ring-1 transition-colors ${
              tab === t.id ? 'bg-abyss-900 text-white ring-abyss-900' : 'bg-white text-ink-2 ring-line hover:text-ink'
            }`}
          >
            {t.label} <span className="ml-1 font-mono text-xs opacity-75">{nf.format(counts[t.id] ?? 0)}</span>
          </button>
        ))}
      </div>

      <Card className="mt-4 overflow-hidden">
        {loading ? (
          <SonarLoader />
        ) : error ? (
          <div className="p-4">
            <ErrorNote error={error} onRetry={() => reload()} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={CircleCheck} title="Antrean kosong" text="Tidak ada laporan di tahap ini." />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <QueueRow key={r.id} report={r} onAction={(status) => setAction({ report: r, status })} />
            ))}
          </ul>
        )}
      </Card>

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
  const zone = zoneOf(r.depth_m)
  return (
    <li className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 gap-3">
        <span className="w-1.5 shrink-0 self-stretch rounded-full" style={{ background: r.status === 'selesai' ? '#0aac23' : zone.color }} aria-hidden="true" />
        <ReportPhoto path={r.thumb_path || r.photo_path} category={r.category} className="size-14 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <Link to={`/laporan/${r.code}`} className="flex items-center gap-1.5 text-sm font-semibold hover:underline">
            <CategoryIcon id={r.category} className="size-4 shrink-0 text-abyss-700" />
            <span className="truncate">{r.category_label}</span>
          </Link>
          <p className="line-clamp-1 text-xs text-ink-2">{r.description || 'Tanpa keterangan'}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2">
            <span className="font-mono">{r.code}</span>
            {r.status !== 'selesai' && <ZoneBadge depth={r.depth_m} />}
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden="true" />
              {1 + r.support_count}
            </span>
            <span>{r.status === 'selesai' ? `selesai dalam ${formatDays(r.days_open)}` : `masuk ${timeAgo(r.created_at)}`}</span>
            {r.reopen_count > 0 && <span className="font-semibold text-[#c25a26]">dibuka kembali ×{r.reopen_count}</span>}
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
          <Button size="sm" onClick={() => onAction('selesai')}>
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
      className="fixed inset-0 z-[2000] flex items-end justify-center bg-abyss-950/60 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-title"
    >
      <Card as="form" onSubmit={submit} className="w-full max-w-lg rounded-b-none p-5 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="action-title" className="text-lg font-extrabold">
              {finishing ? 'Tandai selesai' : 'Mulai proses'}
            </h2>
            <p className="text-sm text-ink-2">
              {report.category_label} · <span className="font-mono">{report.code}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-ink-2 hover:bg-foam" aria-label="Tutup">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {finishing && (
          <div className="mt-4">
            <span className="text-sm font-semibold">
              Foto bukti penanganan <span className="text-danger">*</span>
            </span>
            {preview ? (
              <div className="relative mt-2 overflow-hidden rounded-xl">
                <img src={preview} alt="Pratinjau foto bukti" className="max-h-56 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  className="absolute top-2 right-2 rounded-full bg-abyss-900/80 p-1.5 text-white"
                  aria-label="Hapus foto"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-foam px-4 py-6 text-sm text-ink-2 hover:border-sonar-400">
                <Camera className="size-5 text-abyss-700" aria-hidden="true" />
                Ambil atau pilih foto sesudah perbaikan
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
            )}
            <p className="mt-1.5 text-xs text-ink-2">Foto ini tampil ke publik sebagai bukti, berdampingan dengan foto laporan warga.</p>
          </div>
        )}

        <label className="mt-4 block">
          <span className="text-sm font-semibold">
            Catatan untuk warga <span className="font-normal text-ink-2">(opsional)</span>
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={finishing ? 'Contoh: lubang sudah ditambal aspal panas.' : 'Contoh: tim dijadwalkan ke lokasi besok pagi.'}
            className="mt-1.5 w-full rounded-xl bg-foam p-3 text-sm ring-1 ring-line focus:bg-white focus:ring-2 focus:ring-sonar-400 focus:outline-none"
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
      </Card>
    </div>
  )
}
