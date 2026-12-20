import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../lib/motion.js'

// Animasi pembuka: pelampung jatuh ke air, lalu memancarkan gelombang sonar ke bawah, lalu nama Sonar muncul.
// Hanya sekali per sesi browser, hanya saat masuk dari beranda (tautan langsung ke laporan, misalnya dari
// poster QR, tidak ditahan), dan tidak diputar di mode tenang atau saat sistem meminta gerak dikurangi.
// Klik, ketuk, atau tombol apa pun melewatinya.
const KEY = 'sonar-intro'
// Dibuat singkat (±1,1 detik total) karena kecepatan tampil halaman pertama ikut dinilai.
// Pudarnya dijalankan CSS (.intro di index.css, nilai yang sama); timer di sini hanya merapikan DOM.
const HOLD = 850 // lama tampil sebelum menghilang (ms)
const FADE = 300

function shouldPlay() {
  try {
    if (window.location.pathname !== '/' || sessionStorage.getItem(KEY)) return false
  } catch {
    return false
  }
  return !prefersReducedMotion()
}

export default function Intro() {
  const [phase, setPhase] = useState(() => (shouldPlay() ? 'in' : 'done'))
  // Dihitung dari saat intro pertama dirender, bukan saat efek berjalan (efek bisa tertunda).
  const [start] = useState(() => performance.now())

  useEffect(() => {
    const html = document.documentElement
    if (phase === 'in') {
      sessionStorage.setItem(KEY, '1')
      html.setAttribute('data-intro', '')
      const skip = () => setPhase('out')
      const t = setTimeout(skip, Math.max(0, HOLD - (performance.now() - start)))
      window.addEventListener('keydown', skip)
      return () => {
        clearTimeout(t)
        window.removeEventListener('keydown', skip)
      }
    }
    // Saat layar pembuka mulai memudar, animasi halaman di baliknya dilepas.
    html.removeAttribute('data-intro')
    window.dispatchEvent(new Event('sonar:intro-selesai'))
    if (phase === 'out') {
      const t = setTimeout(() => setPhase('done'), FADE)
      return () => clearTimeout(t)
    }
  }, [phase, start])

  if (phase === 'done') return null
  return (
    <div className={`intro${phase === 'out' ? ' intro-out' : ''}`} aria-hidden="true" onPointerDown={() => setPhase('out')}>
      <div className="intro-mark">
        <svg viewBox="0 0 32 32" className="intro-logo">
          <circle className="intro-ping" cx="16" cy="8" r="4.2" />
          <circle className="intro-ping" cx="16" cy="8" r="4.2" style={{ animationDelay: '0.5s' }} />
          <path className="intro-wave" style={{ '--i': 0 }} d="M22.93 12 A8 8 0 0 1 9.07 12" />
          <path className="intro-wave" style={{ '--i': 1 }} strokeOpacity=".55" d="M27.26 14.5 A13 13 0 0 1 4.74 14.5" />
          <path className="intro-wave" style={{ '--i': 2 }} strokeOpacity=".25" d="M30.72 16.5 A17 17 0 0 1 1.28 16.5" />
          <circle className="intro-buoy" cx="16" cy="8" r="4.2" />
        </svg>
        <div className="intro-word">Sonar</div>
        <div className="intro-tag">Laporan warga yang tidak tenggelam</div>
      </div>
    </div>
  )
}
