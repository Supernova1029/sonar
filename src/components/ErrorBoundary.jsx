import { Component } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from './ui.jsx'

const RELOAD_KEY = 'sonar-muat-ulang'

// Potongan JavaScript halaman gagal dimuat: biasanya karena situs baru di-deploy ulang
// saat halaman lama masih terbuka, sehingga nama berkas lamanya sudah tidak ada.
const isChunkError = (error) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|Unable to preload CSS/i.test(
    String(error?.message ?? error),
  )

// Bila satu halaman error, warga melihat pesan dan tombol muat ulang, bukan layar kosong.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    console.error(error)
    // Versi baru situs: muat ulang otomatis, paling sering sekali per menit agar tidak berputar terus.
    const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0
    if (isChunkError(error) && Date.now() - last > 60_000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
      window.location.reload()
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-4 py-16 text-center" role="alert">
        <TriangleAlert className="size-8 text-sonar-400" aria-hidden="true" />
        <h1 className="mt-3 text-[32px] leading-tight font-bold">Sinyal sonar terputus</h1>
        <p className="mt-2 text-[17px] text-ink-2">
          Halaman ini gagal dimuat. Coba muat ulang. Kalau masih gagal, kembali ke beranda.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Muat ulang
          </Button>
          <Button variant="ghost" onClick={() => window.location.assign('/')}>
            Ke beranda
          </Button>
        </div>
      </div>
    )
  }
}
