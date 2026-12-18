import { Compass } from 'lucide-react'
import { Button, EmptyState } from '../components/ui.jsx'

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-xl flex-1 px-4 py-10">
      <EmptyState
        icon={Compass}
        headingAs="h1"
        title="Halaman tidak ditemukan"
        text="Sinyal sonar tidak memantul dari alamat ini."
        action={<Button to="/">Kembali ke beranda</Button>}
      />
    </div>
  )
}
