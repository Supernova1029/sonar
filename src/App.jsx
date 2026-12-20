import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import Navbar from './components/Navbar.jsx'
import Ocean from './components/Ocean.jsx'
import { StatusWatcher, Toasts } from './components/Kabar.jsx'
import { ConfigBanner, SonarLoader } from './components/ui.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Intro from './components/Intro.jsx'
import Home from './pages/Home.jsx'
import { useCalm, useScrollReveal } from './lib/motion.js'

// Halaman dimuat terpisah (code splitting) supaya beranda ringan dibuka.
const MapPage = lazy(() => import('./pages/MapPage.jsx'))
const ReportPage = lazy(() => import('./pages/ReportPage.jsx'))
const DetailPage = lazy(() => import('./pages/DetailPage.jsx'))
const StatsPage = lazy(() => import('./pages/StatsPage.jsx'))
const MinePage = lazy(() => import('./pages/MinePage.jsx'))
const OfficerPage = lazy(() => import('./pages/OfficerPage.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))

const HOME_TITLE = 'Sonar — Laporan warga yang tidak tenggelam'
const TITLES = {
  '/peta': 'Peta laporan',
  '/lapor': 'Laporkan kerusakan',
  '/pantau': 'Pantau penanganan',
  '/laporanku': 'Laporanku',
  '/petugas': 'Halaman petugas',
}

// Judul tab mengikuti halaman (juga dibacakan pembaca layar saat pindah halaman).
function DocumentTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const code = pathname.match(/^\/laporan\/([^/]+)/)?.[1]
    const page = code ? `Laporan ${decodeURIComponent(code).toUpperCase()}` : TITLES[pathname]
    document.title = pathname === '/' ? HOME_TITLE : `${page ?? 'Halaman tidak ditemukan'} · Sonar`
  }, [pathname])
  return null
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  const location = useLocation()
  useScrollReveal()
  const calm = useCalm()
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[2000] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2.5 focus:font-semibold focus:text-deep-900"
      >
        Lewati ke konten utama
      </a>
      {/* Mode tenang diganti: laut digambar ulang, diam atau bergerak. */}
      <Ocean key={calm ? 'tenang' : 'gerak'} />
      <Intro />
      <DocumentTitle />
      <StatusWatcher />
      <Toasts />
      <ScrollToTop />
      <Navbar />
      <ConfigBanner />
      <main id="konten" tabIndex={-1} className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] outline-none md:pb-0">
        <Suspense fallback={<SonarLoader />}>
          {/* Setiap pindah halaman, isi baru naik pelan dari bawah */}
          <div key={location.pathname} className="page-in flex flex-1 flex-col">
            <ErrorBoundary>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/peta" element={<MapPage />} />
                <Route path="/lapor" element={<ReportPage />} />
                <Route path="/laporan/:code" element={<DetailPage />} />
                <Route path="/pantau" element={<StatsPage />} />
                <Route path="/laporanku" element={<MinePage />} />
                <Route path="/petugas" element={<OfficerPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </ErrorBoundary>
          </div>
        </Suspense>
      </main>
    </div>
  )
}
