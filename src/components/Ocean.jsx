import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { prefersReducedMotion } from '../lib/motion.js'

// Warna air dari permukaan sampai dasar. Di beranda, warna latar mengikuti seberapa jauh halaman digulir:
// makin ke bawah makin gelap, seperti menyelam. Halaman lain berada di kedalaman tetap.
const STOPS = [
  [0, [13, 59, 100]],
  [0.22, [10, 44, 77]],
  [0.5, [7, 31, 56]],
  [0.78, [4, 20, 39]],
  [1, [2, 9, 17]],
]
const PAGE_DEPTH = 0.62

function waterAt(p) {
  for (let i = 1; i < STOPS.length; i++) {
    const [p1, c1] = STOPS[i]
    if (p <= p1) {
      const [p0, c0] = STOPS[i - 1]
      const t = (p - p0) / (p1 - p0)
      return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * t)).join(' ')})`
    }
  }
  return `rgb(${STOPS[STOPS.length - 1][1].join(' ')})`
}

// Lapisan laut di belakang seluruh isi: warna air, cahaya dari permukaan, dan "salju laut"
// (partikel halus yang melayang turun di laut dalam) yang bergeser saat halaman digulir.
export default function Ocean() {
  const { pathname } = useLocation()
  const home = pathname === '/'
  const waterRef = useRef(null)
  const raysRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const water = waterRef.current
    const rays = raysRef.current
    let raf = 0
    const paint = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = home ? (max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0) : PAGE_DEPTH
      water.style.backgroundColor = waterAt(p)
      rays.style.opacity = home ? String(Math.max(0, 1 - window.scrollY / 700)) : '0.28'
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint)
    }
    paint()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [home])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const still = prefersReducedMotion()
    let w = 0
    let h = 0
    let flakes = []
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#cfe6f5'
      const count = Math.round((w * h) / 26000)
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.5 + Math.random() * 1.3,
        a: 0.12 + Math.random() * 0.38,
        fall: 4 + Math.random() * 12, // px per detik
        depth: 0.08 + Math.random() * 0.42, // seberapa ikut bergeser saat digulir (paralaks)
        sway: 4 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
      }))
    }
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h)
      const sy = window.scrollY
      for (const f of flakes) {
        const y = (((f.y + (still ? 0 : (t / 1000) * f.fall) - sy * f.depth) % h) + h) % h
        const x = f.x + (still ? 0 : Math.sin(t / 2600 + f.phase) * f.sway)
        ctx.globalAlpha = f.a
        ctx.beginPath()
        ctx.arc(x, y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    resize()
    let raf = 0
    let last = 0
    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden || t - last < 33) return // ±30 fps sudah cukup untuk partikel selambat ini
      last = t
      draw(t)
    }
    const onResize = () => {
      resize()
      draw(performance.now())
    }
    if (still) draw(0)
    else raf = requestAnimationFrame(loop)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
      <div ref={waterRef} className="absolute inset-0 bg-deep-900 transition-[background-color] duration-300" />
      <div ref={raysRef} className="sun-rays" />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  )
}
