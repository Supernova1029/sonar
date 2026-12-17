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
        className={`grid place-items-center bg-foam text-ink-2 ${className}`}
        role="img"
        aria-label={alt || 'Foto belum tersedia'}
      >
        <div className="flex flex-col items-center gap-1">
          <CategoryIcon id={category} className={large ? 'size-10' : 'size-6'} />
          {large && <span className="text-[14px]">Foto belum tersedia</span>}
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
