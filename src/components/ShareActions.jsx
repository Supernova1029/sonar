import { useState } from 'react'
import { Check, Link2, MessageCircle, Share2 } from 'lucide-react'

const action =
  'inline-flex items-center gap-1.5 font-semibold underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink'

// Bagikan laporan supaya warga lain ikut menekan Dukung: makin banyak dukungan, makin dalam laporannya
// dan makin cepat masuk antrean petugas. Laporan yang selesai dibagikan sebagai bukti penanganan.
export default function ShareActions({ code, label, done = false, className = '' }) {
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/laporan/${code}`
  const text = done
    ? `Laporan ${label} (${code}) di Sonar sudah selesai ditangani. Lihat foto buktinya:`
    : `Ada laporan ${label} (${code}) yang belum ditangani di Sonar. Kalau kamu juga terdampak, tekan Dukung supaya laporannya makin dalam dan cepat ditangani:`
  // Menu bagikan bawaan hanya di layar sentuh; di laptop cukup WhatsApp dan salin tautan.
  const native = 'share' in navigator && window.matchMedia('(pointer: coarse)').matches

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard tidak tersedia: abaikan */
    }
  }

  async function share() {
    try {
      await navigator.share({ title: `Sonar · ${label}`, text, url })
    } catch {
      /* dibatalkan pengguna */
    }
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] ${className}`}>
      <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" className={action}>
        <MessageCircle className="size-4 text-sonar-300" aria-hidden="true" />
        Bagikan ke WhatsApp
      </a>
      <button type="button" onClick={copy} className={action}>
        {copied ? <Check className="size-4 text-st-good" aria-hidden="true" /> : <Link2 className="size-4 text-sonar-300" aria-hidden="true" />}
        <span aria-live="polite">{copied ? 'Tautan disalin' : 'Salin tautan'}</span>
      </button>
      {native && (
        <button type="button" onClick={share} className={action}>
          <Share2 className="size-4 text-sonar-300" aria-hidden="true" />
          Lainnya
        </button>
      )}
    </div>
  )
}
