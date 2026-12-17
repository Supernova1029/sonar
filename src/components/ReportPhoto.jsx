import { useState } from 'react'
import { photoUrl } from '../lib/api.js'
import { CategoryIcon } from '../lib/categories.jsx'

// Foto laporan; kalau tidak ada / gagal dimuat, tampilkan ilustrasi kategori.
export default function ReportPhoto({ path, category, alt = '', className = '', large = false }) {
  const [failed, setFailed] = useState(false)
  const src = photoUrl(path)
  if (!src || failed) {
    return (
      <div
        className={`grid place-items-center bg-[linear-gradient(160deg,#dbeafe,#84b9f3_55%,#338ced)] text-abyss-800 ${className}`}
        role="img"
        aria-label={alt || 'Foto belum tersedia'}
      >
        <div className="flex flex-col items-center gap-1">
          <CategoryIcon id={category} className={large ? 'size-12 opacity-80' : 'size-6 opacity-80'} />
          {large && <span className="text-xs font-semibold opacity-80">Foto belum tersedia</span>}
        </div>
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`bg-line object-cover ${className}`}
    />
  )
}
