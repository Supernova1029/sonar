import { Link, NavLink } from 'react-router'
import { Activity, FileText, House, Map as MapIcon, Plus, Waves } from 'lucide-react'
import Logo from './Logo.jsx'
import { useUnread } from '../lib/kabar.js'
import { setCalm, useCalm } from '../lib/motion.js'

const LINKS = [
  { to: '/peta', label: 'Peta laporan' },
  { to: '/pantau', label: 'Pantau penanganan' },
  { to: '/laporanku', label: 'Laporanku' },
]

export default function Navbar() {
  return (
    <>
      <header className="sticky top-0 z-[1100] border-b border-line bg-deep-900/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1240px] items-stretch gap-8 px-4 md:px-6">
          <Link to="/" className="flex items-center gap-2" aria-label="Sonar, ke beranda">
            <Logo className="size-8" />
            <span className="font-display text-[27px] leading-none font-bold">Sonar</span>
          </Link>
          <nav className="hidden items-stretch gap-6 md:flex" aria-label="Navigasi utama">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `relative flex items-center text-[16px] font-medium transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:bg-sonar-400 after:transition-transform after:duration-300 after:ease-out ${
                    isActive ? 'text-ink after:scale-x-100' : 'text-ink-2 after:scale-x-0 hover:text-ink hover:after:scale-x-100'
                  }`
                }
              >
                {l.label}
                {l.to === '/laporanku' && <UnreadCount className="ml-1.5" />}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-5">
            <CalmToggle />
            <NavLink
              to="/petugas"
              className={({ isActive }) => `hidden text-[15px] sm:inline ${isActive ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink'}`}
            >
              Masuk petugas
            </NavLink>
            <Link
              to="/lapor"
              className="hidden h-10 items-center gap-1.5 rounded-md bg-sonar-400 px-4 text-[15px] font-semibold text-abyss-950 transition-colors hover:bg-sonar-500 md:inline-flex"
            >
              <Plus className="size-4" aria-hidden="true" />
              Laporkan kerusakan
            </Link>
          </div>
        </div>
      </header>

      {/* Navigasi bawah untuk HP: warga melapor dari lapangan */}
      <nav
        className="fixed inset-x-0 bottom-0 z-[1100] grid grid-cols-5 border-t border-line bg-deep-900/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Navigasi"
      >
        <BottomLink to="/" icon={House} label="Beranda" end />
        <BottomLink to="/peta" icon={MapIcon} label="Peta" />
        <NavLink
          to="/lapor"
          className="m-1.5 flex flex-col items-center justify-center gap-0.5 rounded-md bg-sonar-400 text-abyss-950"
          aria-label="Laporkan kerusakan"
        >
          <Plus className="size-6" strokeWidth={2.5} aria-hidden="true" />
          <span className="text-[12px] font-bold">Lapor</span>
        </NavLink>
        <BottomLink to="/pantau" icon={Activity} label="Pantau" />
        <BottomLink to="/laporanku" icon={FileText} label="Laporanku" badge />
      </nav>
    </>
  )
}

// Mode tenang: matikan animasi laut, ikan, dan efek muncul (aksesibilitas, juga hemat baterai).
function CalmToggle() {
  const calm = useCalm()
  return (
    <button
      type="button"
      onClick={() => setCalm(!calm)}
      aria-pressed={calm}
      title={calm ? 'Nyalakan lagi animasi laut' : 'Matikan animasi laut dan ikan'}
      className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-[14px] font-semibold transition-colors ${
        calm ? 'border-ink bg-ink text-deep-900' : 'border-ink/25 text-ink-2 hover:border-ink/60 hover:text-ink'
      }`}
    >
      <Waves className="size-4" aria-hidden="true" />
      <span className="hidden lg:inline">Mode tenang</span>
      <span className="sr-only lg:hidden">Mode tenang</span>
    </button>
  )
}

// Jumlah kabar status yang belum dibaca (status laporan berubah, dukungan bertambah).
function UnreadCount({ className = '' }) {
  const n = useUnread()
  if (!n) return null
  return (
    <span
      className={`pop-in inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sonar-400 px-1 text-[11px] leading-none font-bold text-abyss-950 ${className}`}
    >
      {n > 9 ? '9+' : n}
      <span className="sr-only"> kabar baru</span>
    </span>
  )
}

function BottomLink({ to, icon: Icon, label, end, badge = false }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `relative flex h-16 flex-col items-center justify-center gap-1 text-[12px] before:absolute before:inset-x-4 before:top-0 before:h-[3px] before:rounded-b-sm before:bg-sonar-400 before:transition-transform before:duration-300 before:ease-out ${
          isActive ? 'font-semibold text-ink before:scale-x-100' : 'font-medium text-ink-2 before:scale-x-0'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="relative">
            <Icon className="size-5" aria-hidden="true" />
            {isActive && <span className="tab-ping" aria-hidden="true" />}
            {badge && <UnreadCount className="absolute -top-1.5 -right-3" />}
          </span>
          {label}
        </>
      )}
    </NavLink>
  )
}
