import { useState } from 'react'
import { useNavigate } from 'react-router'
import { FileText, Search } from 'lucide-react'
import { fetchReportsByIds, myRelations } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { Button, Card, EmptyState, ErrorNote, SonarLoader } from '../components/ui.jsx'
import ReportListItem from '../components/ReportListItem.jsx'

export default function MinePage() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const { data, error, loading, reload } = useAsync(async () => {
    const relations = await myRelations()
    const rows = await fetchReportsByIds([...relations.keys()])
    return rows
      .map((r) => ({ ...r, relation: relations.get(r.id) }))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }, [])
  useRealtimeReports(() => reload(true))

  function lookup(e) {
    e.preventDefault()
    let c = code.trim().toUpperCase().replace(/\s+/g, '')
    if (!c) return
    if (/^[A-Z0-9]{5}$/.test(c)) c = `SNR-${c}`
    navigate(`/laporan/${c}`)
  }

  const mine = (data ?? []).filter((r) => r.relation === 'pelapor')
  const supported = (data ?? []).filter((r) => r.relation === 'pendukung')

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Laporanku</h1>
      <p className="mt-1 text-sm text-ink-2">Pantau laporan yang kamu kirim atau dukung dari perangkat ini.</p>

      <Card as="form" onSubmit={lookup} className="mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="flex-1">
          <span className="text-sm font-semibold">Lacak dengan kode</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="SNR-7K2QP"
            autoCapitalize="characters"
            className="mt-2 h-11 w-full rounded-xl bg-foam px-3 font-mono text-sm uppercase ring-1 ring-line focus:bg-white focus:ring-2 focus:ring-sonar-400 focus:outline-none"
          />
        </label>
        <Button type="submit">
          <Search className="size-4" aria-hidden="true" />
          Lacak
        </Button>
      </Card>

      {loading ? (
        <SonarLoader />
      ) : error ? (
        <ErrorNote className="mt-6" error={error} onRetry={() => reload()} />
      ) : !data?.length ? (
        <Card className="mt-6">
          <EmptyState
            icon={FileText}
            title="Belum ada laporan dari perangkat ini"
            text="Laporan dan dukunganmu tersimpan di browser ini. Simpan kode lacak agar bisa dipantau dari perangkat lain."
            action={<Button to="/lapor">Laporkan kerusakan</Button>}
          />
        </Card>
      ) : (
        <div className="mt-6 space-y-6">
          <Section title="Laporan yang kamu kirim" rows={mine} />
          <Section title="Laporan yang kamu dukung" rows={supported} />
        </div>
      )}
    </div>
  )
}

function Section({ title, rows }) {
  if (!rows.length) return null
  return (
    <section>
      <h2 className="mb-2 text-sm font-bold text-ink-2">
        {title} <span className="font-normal">({rows.length})</span>
      </h2>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id}>
              <ReportListItem report={r} />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
