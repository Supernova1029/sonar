import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { Button } from '../components/ui.jsx'
import SeaColumn from '../components/SeaColumn.jsx'
import Logo from '../components/Logo.jsx'
import { useAsync, useRealtimeReports } from '../lib/hooks.js'
import { fetchFeed } from '../lib/api.js'
import { ZONES, formatDepth, zoneOf } from '../lib/depth.js'
import { formatDays, nf } from '../lib/format.js'

const nf2 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })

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
        <h1 className="text-[50px] leading-[0.95] font-bold sm:text-[66px] lg:text-[82px]">Laporan warga yang tidak tenggelam.</h1>
        <div className="lg:pb-2">
          <p className="max-w-[34rem] text-[18px] leading-relaxed text-ink-2">
            Di kanal aduan biasa, laporan lama tertimbun laporan baru. Di Sonar, setiap hari kerusakan dibiarkan dan setiap
            warga yang ikut mendukung membuat laporannya makin dalam, dan petugas menangani yang paling dalam lebih dulu.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button to="/lapor" size="lg">
              Laporkan kerusakan
            </Button>
            <Button to="/peta" size="lg" variant="ghost">
              Lihat peta laporan
            </Button>
          </div>
        </div>
      </section>

      <SeaColumn reports={data} loading={loading} />

      {/* Deteksi Sonar */}
      <section className="mx-auto grid max-w-[1240px] items-center gap-x-16 gap-y-10 px-4 py-16 md:px-6 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h2 className="text-[38px] leading-[1.02] font-bold md:text-[50px]">Satu kerusakan, satu laporan.</h2>
          <p className="mt-4 max-w-[34rem] text-[17px] leading-relaxed text-ink-2">
            Sebelum laporan terkirim, Sonar memindai radius 100 meter dari titik yang kamu tandai. Kalau kerusakan yang sama
            sudah dilaporkan, kamu cukup menekan <strong className="text-ink">Dukung</strong>. Laporan itu makin dalam, dan
            petugas tidak perlu memilah laporan dobel.
          </p>
          <p className="mt-10 font-display text-[72px] leading-none font-bold tabular-nums">{loading ? '—' : nf.format(s.supports)}</p>
          <p className="mt-2 text-[16px] text-ink-2">dukungan warga yang menggantikan laporan dobel</p>
        </div>
        <ScanDiagram />
      </section>

      {/* Rumus kedalaman */}
      <section className="bg-zone-abisal text-white">
        <div className="mx-auto max-w-[1240px] px-4 py-16 md:px-6 md:py-24">
          <h2 className="max-w-3xl text-[38px] leading-[1.02] font-bold md:text-[50px]">Makin lama dibiarkan, makin dalam tenggelamnya.</h2>
          <p className="mt-8 font-display text-[24px] leading-snug font-medium md:text-[36px]">
            kedalaman = bobot × (100 m × hari + 400 m × ln(1 + dukungan))
          </p>
          {s.deepest && <WorkedExample report={s.deepest} />}
          <div className="mt-12 grid gap-x-10 gap-y-8 border-t border-white/25 pt-8 md:grid-cols-3">
            <Factor title="Hari dibiarkan">Setiap hari tanpa penanganan menambah 100 m, jadi laporan lama tidak bisa tertimbun.</Factor>
            <Factor title="Dukungan warga">
              Dihitung logaritmik, sehingga laporan yang viral tidak menenggelamkan laporan dari daerah yang sepi.
            </Factor>
            <Factor title="Bobot kategori">
              Jalan berlubang, kabel, dan pohon ×1,5 karena paling membahayakan; saluran air, lampu jalan, dan sampah ×1,2.
            </Factor>
          </div>
        </div>
      </section>

      {/* Keterbukaan */}
      <section className="mx-auto max-w-[1240px] px-4 py-16 md:px-6 md:py-24">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <h2 className="text-[38px] leading-[1.02] font-bold md:text-[50px]">Semua orang bisa memeriksa.</h2>
            <p className="mt-4 max-w-[34rem] text-[17px] leading-relaxed text-ink-2">
              Diterima, diproses, dan selesai tercatat beserta waktunya. Petugas wajib mengunggah foto bukti untuk menutup
              laporan, dan warga bisa membukanya kembali kalau perbaikannya belum tuntas.
            </p>
            <Link
              to="/pantau"
              className="mt-6 inline-flex items-center gap-1.5 text-[16px] font-semibold underline decoration-sonar-400 decoration-2 underline-offset-4 hover:decoration-ink"
            >
              Lihat statistik penanganan
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-8 self-start border-t-2 border-ink pt-6 sm:grid-cols-3">
            <Figure value={loading || s.avgDays == null ? '—' : formatDays(s.avgDays)} label="rata-rata sampai ditangani" />
            <Figure value={loading ? '—' : nf.format(s.done)} label="selesai dengan foto bukti" />
            <Figure value={loading ? '—' : nf.format(s.open)} label="masih menunggu penanganan" />
          </dl>
        </div>

        <div className="mt-20">
          <h3 className="text-[26px] font-bold">Smart Governance & Public Service untuk SDG 16</h3>
          <ul className="mt-4 border-t border-ink">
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

      <footer className="bg-ink text-white">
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

function WorkedExample({ report: r }) {
  const zone = zoneOf(r.depth_m)
  return (
    <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-white/80 md:text-[17px]">
      Contoh dari data saat ini, laporan terdalam ({r.category_label.toLowerCase()}, {1 + r.support_count} warga):{' '}
      <span className="whitespace-nowrap">
        {nf2.format(Number(r.weight))} × (100 m × {nf2.format(Number(r.days_open))} hari + 400 m × ln(1 + {r.support_count}))
      </span>{' '}
      = <strong className="text-white">{formatDepth(r.depth_m)}</strong>, {zone.name}.{' '}
      <Link to={`/laporan/${r.code}`} className="font-semibold text-white underline underline-offset-4">
        Buka laporannya
      </Link>
    </p>
  )
}

function Factor({ title, children }) {
  return (
    <div>
      <h3 className="text-[22px] font-semibold">{title}</h3>
      <p className="mt-2 text-[16px] leading-relaxed text-white/80">{children}</p>
    </div>
  )
}

function Figure({ value, label }) {
  return (
    <div>
      <dd className="font-display text-[44px] leading-none font-bold tabular-nums md:text-[52px]">{value}</dd>
      <dt className="mt-2 text-[15px] text-ink-2">{label}</dt>
    </div>
  )
}

// Diagram cara kerja deteksi Sonar (bukan peta sungguhan): radius 100 m dari titik pelapor.
function ScanDiagram() {
  // Koordinat dalam viewBox 560×420; pusat (280,210); 100 m = 150 px.
  const C = { x: 280, y: 210 }
  const A = { x: 293.5, y: 186.6 } // 18 m, kategori sama
  const B = { x: 189.8, y: 177.2 } // 64 m
  const D = { x: 448.9, y: 307.5 } // 130 m, di luar radius
  const pct = (p) => ({ left: `${(p.x / 560) * 100}%`, top: `${(p.y / 420) * 100}%` })
  return (
    <figure className="m-0">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-foam">
        <svg viewBox="0 0 560 420" className="absolute inset-0 size-full" aria-hidden="true">
          {Array.from({ length: 13 }, (_, i) => (
            <line key={`v${i}`} x1={i * 46.7} y1="0" x2={i * 46.7} y2="420" stroke="#e3e6e8" />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 46.7} x2="560" y2={i * 46.7} stroke="#e3e6e8" />
          ))}
          <circle cx={C.x} cy={C.y} r="150" fill="#ff5a1f" fillOpacity=".06" stroke="#0b1820" strokeOpacity=".55" strokeDasharray="6 6" />
          <line x1={A.x} y1={A.y} x2="352" y2="128" stroke="#0b1820" strokeWidth="1.5" />
          <circle cx={B.x} cy={B.y} r="9" fill={ZONES[1].color} stroke="#fff" strokeWidth="3" />
          <circle cx={A.x} cy={A.y} r="10" fill={ZONES[2].color} stroke="#fff" strokeWidth="3" />
          <circle cx={D.x} cy={D.y} r="8" fill="#fff" stroke="#8a969d" strokeWidth="2.5" />
          <circle cx={C.x} cy={C.y} r="11" fill="#ff5a1f" stroke="#fff" strokeWidth="3.5" />
        </svg>

        <span className="halo absolute -translate-x-1/2 translate-y-4 text-[13px] font-semibold whitespace-nowrap md:text-[14px]" style={pct(C)}>
          Titik yang kamu tandai
        </span>
        <span className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[3px] bg-white px-1.5 text-[13px] text-ink-2" style={pct({ x: 174, y: 322 })}>
          radius 100 m
        </span>
        <span className="halo absolute -translate-x-full -translate-y-[155%] pr-1 text-right text-[13px] leading-tight whitespace-nowrap md:text-[14px]" style={pct(B)}>
          Lampu jalan mati
          <br />
          <span className="text-ink-2">64 m</span>
        </span>
        <span className="halo absolute -translate-x-1/2 translate-y-3 text-center text-[13px] leading-tight whitespace-nowrap text-ink-2" style={pct(D)}>
          130 m, di luar radius
        </span>
        <div
          className="absolute w-[min(48%,210px)] -translate-y-[85%] rounded-md border border-ink/15 bg-white p-2.5 shadow-sm md:p-3"
          style={{ top: pct({ x: 352, y: 128 }).top, left: 'min(62.86%, calc(97% - min(48%, 210px)))' }}
        >
          <p className="text-[14px] leading-tight font-semibold md:text-[15px]">Jalan berlubang · 18 m</p>
          <p className="text-[13px] text-ink-2">kategori sama, 14 warga</p>
          <span className="mt-2 inline-flex h-7 items-center rounded-[4px] bg-sonar-400 px-2.5 text-[13px] font-semibold text-ink">Dukung</span>
        </div>
      </div>
      <figcaption className="mt-3 text-[14px] text-ink-2">Ilustrasi: laporan dalam lingkaran ikut dipindai, yang di luar diabaikan.</figcaption>
    </figure>
  )
}
