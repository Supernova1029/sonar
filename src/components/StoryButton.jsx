import { useState } from 'react'
import { ImageDown, LoaderCircle } from 'lucide-react'
import { textAction } from './ui.jsx'
import { saveBlob } from '../lib/download.js'

// Kartu cerita untuk Status WA / Instagram Story. Di HP yang bisa membagikan berkas, langsung membuka menu bagikan;
// selain itu gambarnya diunduh.
export default function StoryButton({ report: r }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function run() {
    setBusy(true)
    setFailed(false)
    try {
      const { makeStory } = await import('../lib/story.js')
      const blob = await makeStory(r, `${window.location.origin}/laporan/${r.code}`)
      const name = `sonar-${r.code}.png`
      const file = new File([blob], name, { type: 'image/png' })
      const touch = window.matchMedia('(pointer: coarse)').matches
      if (touch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] })
        } catch (e) {
          if (e?.name !== 'AbortError') saveBlob(blob, name) // dibatalkan warga: biarkan
        }
      } else saveBlob(blob, name)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" onClick={run} disabled={busy} className={textAction}>
        {busy ? (
          <LoaderCircle className="size-4 animate-spin text-sonar-300" aria-hidden="true" />
        ) : (
          <ImageDown className="size-4 text-sonar-300" aria-hidden="true" />
        )}
        Kartu cerita
      </button>
      {failed && (
        <span role="alert" className="text-[14px] text-danger">
          Kartu gagal dibuat. Coba lagi.
        </span>
      )}
    </>
  )
}
