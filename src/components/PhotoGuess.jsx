import { useEffect, useRef, useState } from 'react'
import { Radar, ScanSearch, X } from 'lucide-react'
import { categoryById } from '../lib/categories.jsx'
import { textAction } from './ui.jsx'
import PhotoHint from './PhotoHint.jsx'

const mb = (n) => (n / 1e6).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// "Tebak dari foto": warga memotret dulu, AI di perangkatnya menebak kategori kerusakan.
// Fotonya sekalian dipakai di formulir laporan, jadi tidak perlu memilih foto dua kali.
export default function PhotoGuess({ photo, onPhoto, onCategory, hint = null }) {
  // { file, status: start | download | compile | run | done | error, loaded, total, result }
  const [job, setJob] = useState(null)
  const inputRef = useRef(null)
  const runRef = useRef(0)
  const url = useObjectUrl(photo)

  // Foto dihapus (dari sini atau dari formulir): tebakan lama ikut hilang.
  useEffect(() => {
    if (photo) return
    runRef.current++
    setJob(null)
  }, [photo])

  function onStatus(msg) {
    setJob((j) => {
      if (!j || j.status === 'done' || j.status === 'error') return j
      if (msg.type === 'progress') return { ...j, status: 'download', loaded: msg.loaded, total: msg.total }
      return { ...j, status: msg.stage }
    })
  }

  function open() {
    inputRef.current?.click()
    // Model mulai diunduh selagi warga memilih foto.
    import('../lib/ai.js')
      .then((ai) => ai.warmUp(onStatus))
      .catch(() => {})
  }

  async function analyze(file) {
    const run = ++runRef.current
    setJob({ file, status: 'start' })
    try {
      const ai = await import('../lib/ai.js')
      const result = await ai.guessCategory(file, onStatus)
      if (run !== runRef.current) return
      setJob({ file, status: 'done', result })
      if (result.confident) onCategory(result.ranked[0].id, true)
    } catch (error) {
      if (run !== runRef.current) return
      console.warn('Tebak dari foto gagal:', error)
      setJob({ file, status: 'error' })
    }
  }

  function choose(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // memilih foto yang sama lagi tetap memicu change
    if (!file) return
    onPhoto(file)
    analyze(file)
  }

  const current = job && job.file === photo ? job : null

  return (
    <div className="mt-3">
      <input ref={inputRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={choose} />
      {!photo ? (
        <button
          type="button"
          onClick={open}
          className="flex w-full items-center gap-3 rounded-md border border-dashed border-sonar-400/60 bg-deep-850 p-3 text-left transition-colors hover:border-sonar-400 hover:bg-deep-800"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-sonar-400 text-abyss-950">
            <ScanSearch className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-[16px] leading-tight font-semibold">Mulai dari foto, Sonar menebak kategorinya</span>
            <span className="mt-0.5 block text-[14px] text-ink-2">AI berjalan di perangkatmu. Fotonya sekalian dipakai untuk laporan.</span>
          </span>
        </button>
      ) : (
        <div className="rise-in flex gap-3 rounded-md border border-line bg-deep-800 p-3">
          {url && <img src={url} alt="Foto yang dibaca AI" className="size-[72px] shrink-0 rounded-[4px] object-cover" />}
          <div className="min-w-0 flex-1 text-[15px]" aria-live="polite">
            {current ? (
              <Status job={current} onCategory={onCategory} />
            ) : (
              <button type="button" onClick={() => analyze(photo)} className={textAction}>
                <ScanSearch className="size-4 text-sonar-300" aria-hidden="true" />
                Tebak kategori dari foto ini
              </button>
            )}
            <button type="button" onClick={open} className={`${textAction} mt-2 text-[14px]`}>
              Ganti foto
            </button>
            <PhotoHint issue={hint} className="mt-2" />
          </div>
          <button
            type="button"
            onClick={() => onPhoto(null)}
            className="self-start rounded-[4px] p-1 text-ink-2 transition-colors hover:text-ink"
            aria-label="Hapus foto"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

function Status({ job, onCategory }) {
  if (job.status === 'error')
    return (
      <>
        <p className="font-semibold">AI belum bisa dipakai di perangkat ini.</p>
        <p className="text-[14px] text-ink-2">Pilih kategorinya sendiri di bawah. Fotonya tetap dipakai untuk laporan.</p>
      </>
    )

  if (job.status !== 'done') {
    const downloading = job.status === 'download' && job.total > 0
    return (
      <>
        <p className="flex items-center gap-2 font-semibold">
          <Radar className="size-4 shrink-0 animate-spin text-sonar-400 [animation-duration:2s]" aria-hidden="true" />
          {downloading ? 'Mengunduh AI Sonar, sekali saja…' : job.status === 'compile' ? 'Menyiapkan AI…' : 'Membaca foto…'}
        </p>
        {downloading && (
          <div className="mt-2 max-w-72">
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full origin-left bg-sonar-400 transition-transform duration-150"
                style={{ transform: `scaleX(${Math.min(1, job.loaded / job.total)})` }}
              />
            </div>
            <p className="mt-1 text-[13px] text-ink-2 tabular-nums">
              {mb(job.loaded)} / {mb(job.total)} MB · berikutnya langsung jalan
            </p>
          </div>
        )}
      </>
    )
  }

  const { ranked, notDamage, confident } = job.result
  if (confident) {
    const top = ranked[0]
    return (
      <>
        <p>
          <span className="text-ink-2">Terlihat seperti</span> <strong>{categoryById[top.id].label}</strong>{' '}
          <span className="rounded-[3px] bg-sonar-400 px-1.5 py-px text-[12px] font-bold whitespace-nowrap text-abyss-950 tabular-nums">
            yakin {Math.min(99, Math.round(top.p * 100))}%
          </span>
        </p>
        <p className="mt-0.5 text-[14px] text-ink-2">Kategori sudah dipilih. Kalau keliru, ketuk kategori yang benar.</p>
      </>
    )
  }
  return (
    <>
      <p className="font-semibold">{notDamage >= 0.6 ? 'Foto ini kurang jelas menunjukkan kerusakan.' : 'Sonar belum yakin.'}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
        Mungkin
        {ranked.slice(0, 2).map(({ id }) => (
          <button
            key={id}
            type="button"
            onClick={() => onCategory(id, true)}
            className="rounded-[4px] border border-ink/25 px-2 py-1 font-semibold text-ink transition-colors hover:border-ink"
          >
            {categoryById[id].short}
          </button>
        ))}
        <span>atau pilih sendiri.</span>
      </p>
    </>
  )
}

function useObjectUrl(file) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!file) {
      setUrl(null)
      return
    }
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  return url
}
