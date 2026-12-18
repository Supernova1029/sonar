import { Link } from 'react-router'
import { ArrowRight, Radar } from 'lucide-react'
import { Button, CountUp } from '../components/ui.jsx'
import SeaColumn from '../components/SeaColumn.jsx'
import ScanDemo from '../components/ScanDemo.jsx'
import DepthLab from '../components/DepthLab.jsx'
import Logo from '../components/Logo.jsx'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { fetchFeed } from '../lib/api.js'
import { countDays, formatDays } from '../lib/format.js'
import { sendPing } from '../lib/sealife.js'

function summarize(rows) {
  const open = rows.filter((r) => r.status !== 'selesai')
  const done = rows.filter((r) => r.status === 'selesai')
  return {
    open: open.length,
    done: done.length,
    supports: rows.reduce((s, r) => s + (r.support_count || 0), 0),
    avgDays: done.length ? done.reduce((s, r) => s + Number(r.days_open), 0) / done.length : null,
    deepest: [...open].sort((a, b) => b.depth_m - a.depth_m)[0] ?? null,
  }
}

const SDG = [
  [
    '16.6',
    'Lembaga yang efektif, akuntabel, dan transparan',
    'Status, foto bukti, dan lama penanganan setiap laporan terbuka untuk publik. Perbaikan yang tidak tuntas bisa dibuka kembali oleh warga.',
  ],
  [
    '16.7',
    'Keputusan yang responsif dan partisipatif',
    'Dukungan warga ikut menentukan urutan antrean petugas, bukan hanya siapa yang paling keras bersuara.',
  ],
  ['16.10', 'Akses publik terhadap informasi', 'Peta, riwayat, dan statistik penanganan bisa dibuka siapa pun tanpa login.'],
]

export default function Home() {
  const { data, loading, reload } = useAsync(fetchFeed, [])
  useRealtimeReports(() => reload(true))
  const s = summarize(data ?? [])

  return (
    <>
      <section className="mx-auto grid max-w-[1240px] gap-x-14 gap-y-6 px-4 pt-10 pb-8 md:px-6 md:pt-16 md:pb-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-end">
        <h1 data-reveal="title" className="text-[50px] leading-[0.95] font-bold sm:text-[66px] lg:text-[82px]">
          Laporan warga yang tidak tenggelam
          <span className="title-buoy" aria-hidden="true" />
        </h1>
        <div className="lg:pb-2">
          <p data-reveal="up" style={{ '--d': '180ms' }} className="max-w-[34rem] text-[18px] leading-relaxed text-ink-2">
            Di kanal aduan biasa, laporan lama tertimbun laporan baru. Di Sonar, setiap hari kerusakan dibiarkan dan setiap
            warga yang ikut mendukung membuat laporannya makin dalam, dan petugas menangani yang paling dalam lebih dulu.
          </p>
          <div data-reveal="up" style={{ '--d': '300ms' }} className="mt-6 flex flex-wrap gap-3">
            <Button to="/lapor" size="lg">
              Laporkan kerusakan
            </Button>
            <Button to="/peta" size="lg" variant="ghost">
              Lihat peta laporan
            </Button>
          </div>
          <p
            data-reveal="up"
            style={{ '--d': '420ms' }}
            className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-2 motion-reduce:hidden"
          >
            <button
              type="button"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                sendPing(r.left + 8, r.top + r.height / 2)
              }}
              className="inline-flex items-center gap-1.5 font-semibold text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink"
            >
              <Radar className="size-4 text-sonar-300" aria-hidden="true" />
              Kirim ping sonar
            </button>
            <span className="pointer-coarse:hidden">atau klik air di mana saja.</span>
            <span className="hidden pointer-coarse:inline">atau ketuk air di mana saja.</span>
          </p>
        </div>
      </section>

      <SeaColumn reports={data} loading={loading} />

      {/* Deteksi Sonar */}
      <section className="mx-auto grid max-w-[1240px] items-center gap-x-16 gap-y-10 px-4 py-16 md:px-6 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h2 data-reveal="title" className="text-[38px] leading-[1.02] font-bold md:text-[50px]">
            Satu kerusakan, satu laporan.
          </h2>
          <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-4 max-w-[34rem] text-[17px] leading-relaxed text-ink-2">
            Sebelum laporan terkirim, Sonar memindai radius 100 meter dari titik yang kamu tandai. Kalau kerusakan yang sama
            sudah dilaporkan, kamu cukup menekan <strong className="text-ink">Dukung</strong>. Laporan itu makin dalam, dan
            petugas tidak perlu memilah laporan dobel.
          </p>
          <div data-reveal="up" style={{ '--d': '200ms' }}>
            <p className="mt-10 font-display text-[72px] leading-none font-bold">{loading ? '—' : <CountUp value={s.supports} />}</p>
            <p className="mt-2 text-[16px] text-ink-2">dukungan warga yang menggantikan laporan dobel</p>
          </div>
        </div>
        <div data-reveal="up" style={{ '--d': '150ms' }}>
          <ScanDemo />
        </div>
      </section>

      {/* Rumus kedalaman */}
      <section className="text-white">
        <div className="mx-auto max-w-[1240px] px-4 py-16 md:px-6 md:py-24">
          <h2 data-reveal="title" className="max-w-3xl text-[38px] leading-[1.02] font-bold md:text-[50px]">
            Makin lama dibiarkan, makin dalam tenggelamnya.
          </h2>
          <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-8 font-display text-[24px] leading-snug font-medium md:text-[36px]">
            kedalaman = bobot × (100 m × hari + 400 m × ln(1 + dukungan))
          </p>
          <p data-reveal="up" style={{ '--d': '200ms' }} className="mt-3 text-[17px] text-white/75">
            Geser angkanya, lalu lihat sendiri ke zona mana laporan tenggelam.
          </p>
          <div data-reveal="up" style={{ '--d': '250ms' }}>
            <DepthLab deepest={s.deepest} />
          </div>
        </div>
      </section>

      {/* Keterbukaan */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 md:px-6 md:py-24">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <h2 data-reveal="title" className="text-[38px] leading-[1.02] font-bold md:text-[50px]">
              Semua orang bisa memeriksa.
            </h2>
            <p data-reveal="up" style={{ '--d': '120ms' }} className="mt-4 max-w-[34rem] text-[17px] leading-relaxed text-ink-2">
              Diterima, diproses, dan selesai tercatat beserta waktunya. Petugas wajib mengunggah foto bukti untuk menutup
              laporan, dan warga bisa membukanya kembali kalau perbaikannya belum tuntas.
            </p>
            <Link
              to="/pantau"
              data-reveal="up"
              style={{ '--d': '200ms' }}
              className="mt-6 inline-flex items-center gap-1.5 text-[16px] font-semibold underline decoration-sonar-400 decoration-2 underline-offset-4 hover:decoration-ink"
            >
              Lihat statistik penanganan
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="self-start">
            <div data-reveal="rule" className="h-0.5 bg-ink" />
            <dl data-reveal="list" style={{ '--d': '250ms' }} className="grid grid-cols-2 gap-x-8 gap-y-8 pt-6 sm:grid-cols-3">
              <Figure
                value={loading || s.avgDays == null ? '—' : <CountUp value={s.avgDays} format={countDays} final={formatDays} />}
                label="rata-rata sampai ditangani"
              />
              <Figure value={loading ? '—' : <CountUp value={s.done} />} label="selesai dengan foto bukti" />
              <Figure value={loading ? '—' : <CountUp value={s.open} />} label="masih menunggu penanganan" />
            </dl>
          </div>
        </div>

        <div className="mt-20">
          <h3 data-reveal="title" className="text-[26px] font-bold">
            Smart Governance & Public Service untuk SDG 16
          </h3>
          <div data-reveal="rule" style={{ '--d': '150ms' }} className="mt-4 h-px bg-ink" />
          <ul data-reveal="list" style={{ '--d': '300ms' }}>
            {SDG.map(([no, title, text]) => (
              <li key={no} className="grid gap-x-8 gap-y-1 border-b border-line py-5 md:grid-cols-[110px_minmax(0,1fr)_minmax(0,1.5fr)]">
                <span className="font-display text-[30px] leading-none font-bold">{no}</span>
                <span className="text-[17px] font-semibold">{title}</span>
                <span className="text-[16px] text-ink-2">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="bg-deep-950 text-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-8 gap-y-5 px-4 py-10 md:px-6">
          <div className="flex items-center gap-3">
            <Logo light className="size-9" />
            <div>
              <p className="font-display text-[26px] leading-none font-bold">Sonar</p>
              <p className="mt-1 text-[14px] text-white/70">Web Application Competition Techcomfest 2027 — Champions of the Deep</p>
            </div>
          </div>
          <Link
            to="/petugas"
            className="text-[15px] font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white"
          >
            Masuk sebagai petugas
          </Link>
        </div>
      </footer>
    </>
  )
}

function Figure({ value, label }) {
  return (
    <div>
      <dd className="font-display text-[44px] leading-none font-bold md:text-[52px]">{value}</dd>
      <dt className="mt-2 text-[15px] text-ink-2">{label}</dt>
    </div>
  )
}
