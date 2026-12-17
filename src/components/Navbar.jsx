import { Link, NavLink } from 'react-router'
import { Activity, FileText, House, Map as MapIcon, Plus } from 'lucide-react'
import Logo from './Logo.jsx'

const LINKS = [
  { to: '/peta', label: 'Peta', icon: MapIcon },
  { to: '/pantau', label: 'Pantau', icon: Activity },
  { to: '/laporanku', label: 'Laporanku', icon: FileText },
]

export default function Navbar() {
  return (
    <>
      <header className="sticky top-0 z-[1100] bg-abyss-900/95 text-white backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <Logo className="size-7" />
            Sonar
          </Link>
          <nav className="hidden items-center gap-1 text-sm md:flex" aria-label="Navigasi utama">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 font-medium transition-colors ${isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:text-white'}`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <NavLink
              to="/petugas"
              className={({ isActive }) => `hidden text-sm sm:inline ${isActive ? 'text-white' : 'text-white/55 hover:text-white'}`}
            >
              Petugas
            </NavLink>
            <Link
              to="/lapor"
              className="hidden h-9 items-center gap-1.5 rounded-xl bg-sonar-400 px-3 text-sm font-bold text-abyss-950 transition-colors hover:bg-sonar-300 md:inline-flex"
            >
              <Plus className="size-4" aria-hidden="true" />
              Lapor
            </Link>
          </div>
        </div>
      </header>

      {/* Navigasi bawah untuk HP: warga melapor dari lapangan */}
      <nav
        className="fixed inset-x-0 bottom-0 z-[1100] grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Navigasi"
      >
        <BottomLink to="/" icon={House} label="Beranda" end />
        <BottomLink to="/peta" icon={MapIcon} label="Peta" />
        <NavLink to="/lapor" className="flex flex-col items-center justify-center" aria-label="Lapor kerusakan">
          <span className="-mt-5 grid size-13 place-items-center rounded-2xl bg-sonar-400 text-abyss-950 shadow-lg shadow-sonar-500/30 ring-4 ring-white">
            <Plus className="size-6" aria-hidden="true" />
          </span>
          <span className="mt-0.5 text-[11px] font-semibold text-ink">Lapor</span>
        </NavLink>
        <BottomLink to="/pantau" icon={Activity} label="Pantau" />
        <BottomLink to="/laporanku" icon={FileText} label="Laporanku" />
      </nav>
    </>
  )
}

function BottomLink({ to, icon: Icon, label, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-abyss-900' : 'text-ink-2'}`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`size-5 ${isActive ? 'text-sonar-700' : ''}`} aria-hidden="true" />
          {label}
        </>
      )}
    </NavLink>
  )
}
