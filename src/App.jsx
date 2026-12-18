import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import Navbar from './components/Navbar.jsx'
import Ocean from './components/Ocean.jsx'
import { StatusWatcher, Toasts } from './components/Kabar.jsx'
import { ConfigBanner, SonarLoader } from './components/ui.jsx'
import Home from './pages/Home.jsx'
import { useScrollReveal } from './lib/motion.js'

// Halaman dimuat terpisah (code splitting) supaya beranda ringan dibuka.
const MapPage = lazy(() => import('./pages/MapPage.jsx'))
const ReportPage = lazy(() => import('./pages/ReportPage.jsx'))
const DetailPage = lazy(() => import('./pages/DetailPage.jsx'))
const StatsPage = lazy(() => import('./pages/StatsPage.jsx'))
const MinePage = lazy(() => import('./pages/MinePage.jsx'))
const OfficerPage = lazy(() => import('./pages/OfficerPage.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))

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
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <Ocean />
      <StatusWatcher />
      <Toasts />
      <ScrollToTop />
      <Navbar />
      <ConfigBanner />
      <main className="flex flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <Suspense fallback={<SonarLoader />}>
          {/* Setiap pindah halaman, isi baru naik pelan dari bawah */}
          <div key={location.pathname} className="page-in flex flex-1 flex-col">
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
          </div>
        </Suspense>
      </main>
    </div>
  )
}
