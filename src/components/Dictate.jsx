import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { textAction } from './ui.jsx'

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

const ERRORS = {
  'not-allowed': 'Izin mikrofon ditolak. Izinkan mikrofon di browser untuk mendikte.',
  'service-not-allowed': 'Pengenal suara tidak tersedia di browser ini.',
  'no-speech': 'Tidak terdengar suara. Coba lagi lebih dekat ke mikrofon.',
  'audio-capture': 'Mikrofon tidak ditemukan.',
  network: 'Pengenal suara butuh koneksi internet.',
  'language-not-supported': 'Bahasa Indonesia belum didukung pengenal suara browser ini.',
}

// Rapikan hasil dikte jadi satu kalimat: huruf besar di awal, titik di akhir.
export function sentence(text) {
  const t = text.trim().replace(/\s+/g, ' ')
  if (!t) return ''
  const s = t.charAt(0).toUpperCase() + t.slice(1)
  return /[.!?]$/.test(s) ? s : `${s}.`
}

/**
 * Isi keterangan dengan suara (Web Speech API, bahasa Indonesia), membantu warga yang sulit mengetik.
 * Tombol hanya muncul bila browser mendukung. onText menerima kalimat final, onInterim teks sementara.
 */
export default function Dictate({ onText, onInterim, className = '' }) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState(null)
  const rec = useRef(null)
  const handlers = useRef({ onText, onInterim })
  useEffect(() => {
    handlers.current = { onText, onInterim }
  })
  useEffect(() => () => rec.current?.abort(), [])
  if (!Recognition) return null

  function start() {
    setError(null)
    const r = new Recognition()
    r.lang = 'id-ID'
    r.interimResults = true
    r.continuous = false
    r.maxAlternatives = 1
    r.onresult = (e) => {
      let final = ''
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript
        else interim += e.results[i][0].transcript
      }
      if (final.trim()) handlers.current.onText?.(sentence(final))
      handlers.current.onInterim?.(interim)
    }
    r.onerror = (e) => {
      if (e.error !== 'aborted') setError(ERRORS[e.error] ?? 'Pengenal suara berhenti. Coba lagi.')
    }
    r.onend = () => {
      setListening(false)
      handlers.current.onInterim?.('')
      rec.current = null
    }
    rec.current = r
    try {
      r.start()
      setListening(true)
    } catch {
      rec.current = null
      setError('Pengenal suara tidak bisa dimulai. Coba lagi.')
    }
  }

  return (
    <span className={`inline-flex flex-col items-end gap-1 ${className}`}>
      <button
        type="button"
        onClick={() => (listening ? rec.current?.stop() : start())}
        aria-pressed={listening}
        className={`${textAction} text-[15px]`}
      >
        {listening ? (
          <>
            <span className="relative flex size-4 items-center justify-center" aria-hidden="true">
              <span className="absolute inset-0 animate-ping rounded-full bg-danger/60" />
              <Square className="relative size-3 fill-current text-danger" />
            </span>
            Berhenti
          </>
        ) : (
          <>
            <Mic className="size-4 text-sonar-300" aria-hidden="true" />
            Dikte
          </>
        )}
      </button>
      {error && (
        <span className="max-w-64 text-right text-[13px] text-danger" role="alert">
          {error}
        </span>
      )}
    </span>
  )
}
