import { Link } from 'react-router'
import {
  ArrowRight,
  Camera,
  Eye,
  Landmark,
  Layers,
  Megaphone,
  Radar,
  Scale,
  ShieldCheck,
  Timer,
  Users,
} from 'lucide-react'
import { Button, Card, SectionTitle } from '../components/ui.jsx'
import SonarRadar from '../components/SonarRadar.jsx'
import { useAsync } from '../lib/hooks.js'
import { fetchFeed } from '../lib/api.js'
import { isConfigured } from '../lib/supabase.js'
import { ZONES } from '../lib/depth.js'
import { formatDays, nf } from '../lib/format.js'

function summarize(rows) {
  const done = rows.filter((r) => r.status === 'selesai')
  return {
    total: rows.length,
    prevented: rows.reduce((s, r) => s + (r.support_count || 0), 0),
    avgDays: done.length ? done.reduce((s, r) => s + Number(r.days_open), 0) / done.length : null,
    hasDemo: rows.some((r) => r.is_demo),
  }
}

const PROBLEMS = [
  {
    icon: Eye,
    title: 'Warga tidak tahu nasib laporannya',
    text: 'Setelah melapor, tidak ada kabar: diterima, dikerjakan, atau dilupakan? Kepercayaan pada kanal aduan pun turun.',
  },
  {
    icon: Layers,
    title: 'Satu kerusakan, puluhan laporan',
    text: 'Lubang yang sama dilaporkan berulang kali. Petugas sibuk memilah laporan dobel, bukan memperbaiki.',
  },
  {
    icon: Timer,
    title: 'Laporan lama justru tenggelam',
    text: 'Laporan baru menimbun laporan lama. Kerusakan yang paling lama dibiarkan malah paling tidak terlihat.',
  },
]

const STEPS = [
  {
    icon: Camera,
    title: 'Lapor dalam satu menit',
    text: 'Foto, kategori, dan titik di peta. Tanpa membuat akun.',
  },
  {
    icon: Radar,
    title: 'Deteksi Sonar',
    text: 'Sebelum laporan terkirim, Sonar memindai radius 100 m. Kalau kerusakan yang sama sudah dilaporkan, cukup tekan Dukung.',
    highlight: true,
  },
  {
    icon: ShieldCheck,
    title: 'Pantau secara terbuka',
    text: 'Status Diterima → Diproses → Selesai, lengkap dengan foto bukti dan waktu penanganan yang bisa dilihat semua orang.',
  },
]

const SDG = [
  {
    code: '16.6',
    title: 'Lembaga yang efektif, akuntabel, dan transparan',
    text: 'Status, foto bukti, dan waktu penanganan setiap laporan terbuka untuk publik. Laporan yang ditutup tanpa beres bisa dibuka kembali oleh warga.',
  },
  {
    code: '16.7',
    title: 'Keputusan yang responsif dan partisipatif',
    text: 'Dukungan warga ikut menentukan prioritas: antrean petugas diurutkan dari laporan yang paling dalam.',
  },
  {
    code: '16.10',
    title: 'Akses publik terhadap informasi',
    text: 'Peta dan statistik penanganan bisa dibuka siapa pun tanpa login.',
  },
]

export default function Home() {
  const { data } = useAsync(() => (isConfigured ? fetchFeed() : Promise.resolve([])), [])
  const s = summarize(data ?? [])

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-abyss-900 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_75%_35%,rgba(45,212,191,0.16),transparent_60%),linear-gradient(to_bottom,#061a2e,#020b16)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-xs font-medium text-sonar-200 ring-1 ring-white/10">
              <Landmark className="size-3.5" aria-hidden="true" />
              Smart Governance &amp; Public Service · SDG 16
            </p>
            <h1 className="mt-5 text-4xl leading-[1.05] font-extrabold tracking-tight md:text-6xl">
              Laporan warga yang <span className="text-sonar-300">tidak tenggelam.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-white/75 md:text-lg">
              Di kanal aduan biasa, laporan lama tenggelam lalu dilupakan. Di Sonar, makin lama kerusakan dibiarkan dan
              makin banyak warga yang mendukung, makin dalam laporannya tenggelam — dan makin keras sinyalnya sampai
              ditangani.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/lapor" variant="sonar" size="lg">
                <Megaphone className="size-5" aria-hidden="true" />
                Lapor kerusakan
              </Button>
              <Button to="/peta" variant="dark" size="lg">
                Lihat peta laporan
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <HeroStat label="Laporan masuk" value={nf.format(s.total)} />
              <HeroStat label="Dukungan warga" value={nf.format(s.prevented)} />
              <HeroStat label="Rata-rata penanganan" value={s.avgDays == null ? '—' : formatDays(s.avgDays)} />
            </dl>
            {s.hasDemo && <p className="mt-3 text-xs text-white/45">Angka dihitung langsung dari data simulasi untuk demo.</p>}
          </div>
          <SonarRadar className="mx-auto w-full max-w-[300px] md:max-w-[420px]" />
        </div>
      </section>

      {/* ---------- Masalah ---------- */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 md:py-20">
        <SectionTitle eyebrow="Masalahnya" title="Melapor itu mudah. Yang sulit: memastikan laporan tidak hilang.">
          Warga sering melaporkan fasilitas rusak tanpa tahu apakah ditindaklanjuti, dan satu kerusakan bisa dilaporkan
          berkali-kali.
        </SectionTitle>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PROBLEMS.map((p) => (
            <Card key={p.title} className="p-5">
              <p.icon className="size-6 text-abyss-700" aria-hidden="true" />
              <h3 className="mt-3 font-bold">{p.title}</h3>
              <p className="mt-1.5 text-sm text-ink-2">{p.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* ---------- Cara kerja ---------- */}
      <section className="bg-white py-14 md:py-20">
        <div className="mx-auto w-full max-w-6xl px-4">
          <SectionTitle eyebrow="Cara kerja" title="Lapor, deteksi, pantau." />
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((st, i) => (
              <li
                key={st.title}
                className={`relative rounded-2xl p-5 ring-1 ${st.highlight ? 'bg-abyss-900 text-white ring-abyss-900' : 'bg-foam ring-line'}`}
              >
                <span className={`font-mono text-xs ${st.highlight ? 'text-sonar-300' : 'text-ink-2'}`}>0{i + 1}</span>
                <st.icon className={`mt-3 size-7 ${st.highlight ? 'text-sonar-300' : 'text-abyss-700'}`} aria-hidden="true" />
                <h3 className="mt-3 font-bold">{st.title}</h3>
                <p className={`mt-1.5 text-sm ${st.highlight ? 'text-white/75' : 'text-ink-2'}`}>{st.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Kedalaman ---------- */}
      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1fr_1.1fr] md:py-20">
        <div>
          <SectionTitle eyebrow="Indikator kedalaman" title="Makin lama dibiarkan, makin keras sinyalnya.">
            Setiap laporan punya kedalaman. Petugas melihat antrean mulai dari laporan yang paling dalam, jadi yang
            terlama dan paling banyak didukung tidak bisa terlewat.
          </SectionTitle>
          <div className="mt-6 rounded-2xl bg-abyss-900 p-4 font-mono text-sm text-sonar-200">
            kedalaman = bobot × (100 m × hari + 400 m × ln(1 + dukungan))
          </div>
          <ul className="mt-5 space-y-3 text-sm">
            <Point icon={Timer}>Setiap hari dibiarkan, laporan tenggelam 100 m.</Point>
            <Point icon={Users}>
              Dukungan menambah kedalaman secara <b>logaritmik</b>: dukungan awal berdampak besar, sesudahnya makin kecil —
              laporan dari daerah sepi tidak kalah oleh yang viral.
            </Point>
            <Point icon={Scale}>Kategori berbahaya (jalan berlubang, kabel, pohon) tenggelam 1,5× lebih cepat.</Point>
          </ul>
        </div>
        <Card className="p-5 md:p-6">
          <p className="text-sm font-semibold">Zona kedalaman</p>
          <ol className="mt-4 flex flex-col gap-[2px] overflow-hidden rounded-xl">
            {ZONES.map((z, i) => (
              <li key={z.id} className="flex items-center gap-4 bg-foam p-3">
                <span className="h-10 w-2.5 shrink-0 rounded-full" style={{ background: z.color }} aria-hidden="true" />
                <div className="flex-1">
                  <p className="font-semibold">
                    {z.name}{' '}
                    <span className="font-mono text-xs font-normal text-ink-2">
                      {z.max === Infinity ? `≥ ${nf.format(z.min)} m` : `${nf.format(z.min)}–${nf.format(z.max)} m`}
                    </span>
                  </p>
                  <p className="text-sm text-ink-2">{z.desc}</p>
                </div>
                <span className="font-mono text-xs text-ink-2">P{ZONES.length - i}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-ink-2">P1 = prioritas tertinggi. Nama zona mengikuti lapisan laut sungguhan.</p>
        </Card>
      </section>

      {/* ---------- SDG 16 ---------- */}
      <section className="bg-abyss-900 py-14 text-white md:py-20">
        <div className="mx-auto w-full max-w-6xl px-4">
          <SectionTitle dark eyebrow="Sub-tema 1 · SDG 16" title="Pelayanan publik yang transparan dan akuntabel.">
            Sonar menyasar tiga target SDG 16 secara langsung.
          </SectionTitle>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {SDG.map((g) => (
              <div key={g.code} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <p className="font-mono text-sm text-sonar-300">Target {g.code}</p>
                <h3 className="mt-2 font-bold">{g.title}</h3>
                <p className="mt-1.5 text-sm text-white/70">{g.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button to="/lapor" variant="sonar" size="lg">
              Coba laporkan kerusakan
            </Button>
            <Button to="/pantau" variant="dark" size="lg">
              Lihat statistik penanganan
            </Button>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-xs text-ink-2">
        <p>Sonar · Web Application Competition Techcomfest 2027. Laporan pada peta adalah data simulasi untuk demo.</p>
        <Link to="/petugas" className="font-semibold text-ink hover:underline">
          Masuk sebagai petugas →
        </Link>
      </footer>
    </>
  )
}

function HeroStat({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-white/55">{label}</dt>
      <dd className="mt-1 text-xl font-bold md:text-2xl">{value}</dd>
    </div>
  )
}

function Point({ icon: Icon, children }) {
  return (
    <li className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-sonar-700" aria-hidden="true" />
      <span className="text-ink-2">{children}</span>
    </li>
  )
}
