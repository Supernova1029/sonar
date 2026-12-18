import { useState } from 'react'
import { useNavigate } from 'react-router'
import { FileText, Search } from 'lucide-react'
import { fetchReportsByIds, myRelations } from '../lib/api.js'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { Button, EmptyState, ErrorNote, SonarLoader, inputClass } from '../components/ui.jsx'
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
    <div className="mx-auto w-full max-w-[880px] px-4 py-8 md:px-6 md:py-12">
      <h1 data-reveal="title" className="text-[40px] leading-[1.02] font-bold md:text-[52px]">
        Laporanku
      </h1>
      <p data-reveal="up" style={{ '--d': '150ms' }} className="mt-2 text-[17px] text-ink-2">
        Pantau laporan yang kamu kirim atau dukung dari perangkat ini.
      </p>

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
      ) : !data?.length ? (
        <EmptyState
          icon={FileText}
          title="Belum ada laporan dari perangkat ini"
          text="Laporan dan dukunganmu tersimpan di browser ini. Simpan kode lacak agar bisa dipantau dari perangkat lain."
          action={<Button to="/lapor">Laporkan kerusakan</Button>}
        />
      ) : (
        <div className="mt-10 space-y-12">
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
      <h2 data-reveal="title" className="text-[26px] leading-tight font-bold">
        {title} <span className="font-medium text-ink-2">{rows.length}</span>
      </h2>
      <ul data-reveal="list" className="mt-3 divide-y divide-line border-y border-line">
        {rows.map((r) => (
          <li key={r.id}>
            <ReportListItem report={r} />
          </li>
        ))}
      </ul>
    </section>
  )
}
