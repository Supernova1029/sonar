import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { prefersReducedMotion } from '../lib/motion.js'
import { createSeaLife, PAGE_DEPTH, TORCH_R } from '../lib/sealife.js'

// Warna air dari permukaan sampai dasar. Di beranda, warna latar mengikuti seberapa jauh halaman digulir:
// makin ke bawah makin gelap, seperti menyelam. Halaman lain berada di kedalaman tetap.
const STOPS = [
  [0, [13, 59, 100]],
  [0.22, [10, 44, 77]],
  [0.5, [7, 31, 56]],
  [0.78, [4, 20, 39]],
  [1, [2, 9, 17]],
]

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

// Lama "kamera" menyelam saat berpindah halaman.
const DIVE_MS = 1300

const smoothstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Klik pada elemen-elemen ini tidak dianggap klik di air.
const NOT_WATER =
  'a,button,input,select,textarea,label,summary,[role="button"],[role="slider"],[role="tab"],[role="dialog"],[contenteditable="true"],.leaflet-container,[data-no-ping]'

// Elemen tanpa latar sampai ke body berarti titik itu menampakkan air di belakangnya,
// bukan tertutup panel berlatar seperti kartu, peta, atau pita zona.
function showsWater(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const bg = getComputedStyle(n).backgroundColor
    if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return false
  }
  return true
}

// Lapisan laut di belakang seluruh isi: warna air, cahaya dari permukaan, "salju laut", dan
// penghuni laut yang berganti sesuai zona kedalaman. Ikan menghindari kursor, klik di air
// mengirim ping sonar yang menandai makhluk yang terdeteksi, dan di zona gelap kursor menjadi senter.
export default function Ocean() {
  const { pathname } = useLocation()
  const home = pathname === '/'
  const homeRef = useRef(home)
  const kickRef = useRef(null)
  const diveRef = useRef(null)
  const prevPathRef = useRef(null)
  const firstPaintRef = useRef(true)
  const waterRef = useRef(null)
  const raysRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    homeRef.current = home
    kickRef.current?.()
  }, [home])

  useEffect(() => {
    const water = waterRef.current
    const rays = raysRef.current
    const first = firstPaintRef.current
    firstPaintRef.current = false
    let raf = 0
    let settle = 0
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
    // Pindah ke halaman lain = menyelam, kembali ke beranda = naik ke permukaan: warna air dan cahaya
    // matahari berubah pelan seiring gerak kamera. Halaman lain yang dibuka langsung juga mulai dari permukaan.
    if (!prefersReducedMotion() && !(first && home)) {
      if (first) {
        water.style.transitionDuration = '0s'
        rays.style.transitionDuration = '0s'
        water.style.backgroundColor = waterAt(0)
        rays.style.opacity = '1'
        void water.offsetWidth
      }
      water.style.transitionDuration = `${DIVE_MS}ms`
      rays.style.transitionDuration = `${DIVE_MS}ms`
      settle = setTimeout(() => {
        water.style.transitionDuration = ''
        rays.style.transitionDuration = ''
      }, DIVE_MS)
    }
    paint()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
      clearTimeout(settle)
    }
  }, [home])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const still = prefersReducedMotion()
    const fine = window.matchMedia('(pointer: fine)').matches
    const sea = createSeaLife()
    const pointer = { x: -9999, y: -9999, on: false, mouse: fine, until: 0 }
    const env = {
      t: 0,
      dt: 0,
      w: 0,
      h: 0,
      sy: 0,
      S: 0,
      px: 0,
      py: 0,
      pointer: false,
      home: true,
      view: 0,
      torch: 0,
      reveal: () => 0,
      overWater: (x, y) => showsWater(document.elementFromPoint(x, y)),
    }
    let flakes = []
    let mode = null
    let popW = 0
    let dive = null

    // dir -1: menyelam (isi laut naik melewati layar), +1: naik ke permukaan, pecahan = selaman pendek.
    diveRef.current = (dir) => {
      if (still) return
      dive = { t0: performance.now(), dist: dir * Math.min(900, env.h * 0.85) }
    }

    env.reveal = (x, y) => {
      if (!env.torch) return 0
      const d = Math.hypot(x - env.px, y - env.py)
      return d < TORCH_R ? env.torch * (1 - d / TORCH_R) : 0
    }
    const measure = () => {
      env.S = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    }
    const populate = () => {
      mode = homeRef.current
      popW = env.w
      measure()
      sea.populate({ w: env.w, h: env.h, S: env.S, home: mode })
    }
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      env.w = window.innerWidth
      env.h = window.innerHeight
      canvas.width = Math.round(env.w * dpr)
      canvas.height = Math.round(env.h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      measure()
      const count = Math.round((env.w * env.h) / 26000)
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * env.w,
        y: Math.random() * env.h,
        r: 0.5 + Math.random() * 1.3,
        a: 0.12 + Math.random() * 0.38,
        fall: 4 + Math.random() * 12, // px per detik
        depth: 0.08 + Math.random() * 0.42, // seberapa ikut bergeser saat digulir (paralaks)
        sway: 4 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
      }))
      if (mode === null || Math.abs(env.w - popW) > popW * 0.2) populate()
    }

    const draw = () => {
      const { w, h, t, sy } = env
      ctx.clearRect(0, 0, w, h)
      sea.draw(ctx, env, 'deep')
      sea.draw(ctx, env, 'far')
      if (env.torch > 0.01) {
        const glow = ctx.createRadialGradient(env.px, env.py, 0, env.px, env.py, TORCH_R)
        glow.addColorStop(0, 'rgba(160,210,245,0.11)')
        glow.addColorStop(1, 'rgba(160,210,245,0)')
        ctx.globalAlpha = env.torch
        ctx.fillStyle = glow
        ctx.fillRect(env.px - TORCH_R, env.py - TORCH_R, TORCH_R * 2, TORCH_R * 2)
      }
      ctx.fillStyle = '#cfe6f5'
      for (const f of flakes) {
        const y = (((f.y + (still ? 0 : t * f.fall) - sy * f.depth) % h) + h) % h
        const x = f.x + (still ? 0 : Math.sin(t / 2.6 + f.phase) * f.sway)
        // Partikel di dalam sorot senter ikut berkilau.
        ctx.globalAlpha = Math.min(1, f.a * (1 + 2.5 * env.reveal(x, y)))
        ctx.beginPath()
        ctx.arc(x, y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      sea.draw(ctx, env, 'near')
      sea.drawOverlay(ctx, env)
      ctx.globalAlpha = 1
    }

    const frame = (now, dt) => {
      if (homeRef.current !== mode) populate()
      env.t = still ? 0 : now / 1000
      env.dt = dt
      let off = 0
      if (dive) {
        const p = Math.max(0, (now - dive.t0) / DIVE_MS)
        if (p >= 1) dive = null
        else off = dive.dist * (1 - p) ** 3
      }
      env.sy = still ? 0 : window.scrollY + off
      const view = mode ? (env.S > 0 ? Math.min(1, env.sy / env.S) : 0) : PAGE_DEPTH
      env.home = mode
      env.view = view
      const touching = !pointer.mouse && now < pointer.until
      env.pointer = !still && ((pointer.mouse && pointer.on) || touching)
      env.px = pointer.x
      env.py = pointer.y
      env.torch = !still && pointer.mouse && pointer.on ? smoothstep(0.3, 0.62, view) * (mode ? 1 : 0.7) : 0
      sea.update(env)
      draw()
    }

    const onPointer = (e) => {
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.mouse = e.pointerType === 'mouse'
      pointer.on = true
      if (!pointer.mouse) pointer.until = performance.now() + 900
    }
    const onOut = (e) => {
      if (!e.relatedTarget) pointer.on = false
    }
    const onBlur = () => {
      pointer.on = false
    }
    const onClick = (e) => {
      if (e.button !== 0 || e.defaultPrevented) return
      const el = e.target instanceof Element ? e.target : null
      if (!el || el.closest(NOT_WATER)) return
      if (String(window.getSelection?.() ?? '').trim() || !showsWater(el)) return
      sea.ping(e.clientX, e.clientY, env)
    }
    const onPingEvent = (e) => {
      if (e.detail) sea.ping(e.detail.x, e.detail.y, env)
    }

    resize()
    let raf = 0
    let last = 0
    const gap = fine ? 15 : 32 // ±60 fps dengan mouse, ±30 fps di layar sentuh supaya hemat baterai
    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden || now - last < gap) return
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016
      last = now
      frame(now, dt)
    }
    const onResize = () => {
      resize()
      frame(performance.now(), 0)
    }
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    window.addEventListener('resize', onResize)
    if (still) {
      // Tanpa gerak: satu gambar diam, tanpa ping dan tanpa senter.
      frame(0, 0)
      kickRef.current = () => frame(0, 0)
    } else {
      raf = requestAnimationFrame(loop)
      window.addEventListener('pointermove', onPointer, { passive: true })
      window.addEventListener('pointerdown', onPointer, { passive: true })
      document.addEventListener('pointerout', onOut)
      window.addEventListener('blur', onBlur)
      window.addEventListener('click', onClick)
      window.addEventListener('sonar:ping', onPingEvent)
    }
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      kickRef.current = null
      diveRef.current = null
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('pointerout', onOut)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('click', onClick)
      window.removeEventListener('sonar:ping', onPingEvent)
    }
  }, [])

  // Dipasang sesudah efek kanvas supaya diveRef sudah terisi saat halaman pertama dibuka.
  useEffect(() => {
    const prev = prevPathRef.current
    prevPathRef.current = pathname
    if (prev === pathname) return
    if (prev === null) {
      if (!home) diveRef.current?.(-1)
      return
    }
    diveRef.current?.(home ? 1 : prev === '/' ? -1 : -0.4)
  }, [pathname, home])

  return (
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
      <div ref={waterRef} className="absolute inset-0 bg-deep-900 transition-[background-color] duration-300" />
      <div ref={raysRef} className="sun-rays" />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  )
}
