import { TriangleAlert } from 'lucide-react'

const HINTS = {
  gelap: 'Foto tampak gelap. Kalau bisa, foto ulang di tempat lebih terang supaya petugas bisa melihat kerusakannya.',
  terang: 'Foto tampak terlalu terang atau silau. Coba foto ulang dari sudut lain.',
  buram: 'Foto tampak buram. Pegang HP lebih stabil dan ketuk layar untuk fokus ke kerusakannya.',
}

// Saran kualitas foto dari lib/photo-check.js. Hanya saran: laporan tetap bisa dikirim.
export default function PhotoHint({ issue, className = '' }) {
  if (!issue || !HINTS[issue]) return null
  return (
    <p className={`rise-in flex gap-2 text-[14px] text-[#f3c55a] ${className}`} role="status">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {HINTS[issue]}
    </p>
  )
}
