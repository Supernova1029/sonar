import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

// Mode tenang: warga bisa mematikan animasi sendiri (tombol di navigasi), sama seperti
// preferensi "kurangi gerakan" di sistem operasi. Disimpan di perangkat ini.
const CALM_KEY = 'sonar-gerak'
const calmListeners = new Set()

export function isCalm() {
  return typeof document !== 'undefined' && document.documentElement.dataset.gerak === 'tenang'
}

// Dipanggil sekali sebelum aplikasi digambar, supaya animasi pembuka pun ikut mati.
export function initCalm() {
  try {
    if (localStorage.getItem(CALM_KEY) === 'tenang') document.documentElement.dataset.gerak = 'tenang'
  } catch {
    /* penyimpanan diblokir: abaikan */
  }
}

export function setCalm(on) {
  if (on) document.documentElement.dataset.gerak = 'tenang'
  else delete document.documentElement.dataset.gerak
  try {
    if (on) localStorage.setItem(CALM_KEY, 'tenang')
    else localStorage.removeItem(CALM_KEY)
  } catch {
    /* penyimpanan diblokir: tetap berlaku sampai halaman ditutup */
  }
  calmListeners.forEach((l) => l())
  window.dispatchEvent(new Event('sonar:gerak'))
}

export function useCalm() {
  return useSyncExternalStore(
    (l) => {
      calmListeners.add(l)
      return () => calmListeners.delete(l)
    },
    isCalm,
    () => false,
  )
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && (isCalm() || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

// true setelah elemen pertama kali terlihat di layar (sekali saja).
// Mengembalikan callback ref, jadi tetap bekerja bila elemennya baru muncul belakangan.
export function useInView({ threshold = 0.2, rootMargin = '0px' } = {}) {
  const [node, setNode] = useState(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (inView || !node) return
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold, rootMargin },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [node, inView, threshold, rootMargin])
  return [setNode, inView]
}

// Satu pengamat untuk seluruh aplikasi: elemen ber-data-reveal diberi data-in sekali, saat pertama masuk layar.
// Elemen yang muncul belakangan (data selesai dimuat, pindah halaman) ikut terdaftar lewat MutationObserver.
export function useScrollReveal() {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return
    // Selama animasi pembuka tampil, elemen yang terlihat disimpan dulu dan baru dimunculkan setelahnya.
    const held = new Set()
    const reveal = (el) => {
      if (document.documentElement.hasAttribute('data-intro')) return void held.add(el)
      if (el.dataset.reveal === 'list') [...el.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 10)))
      el.setAttribute('data-in', '')
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          io.unobserve(e.target)
          reveal(e.target)
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    // Tanpa gerak (mode tenang atau preferensi sistem), semua langsung tampil.
    const watch = (root) => {
      const show = prefersReducedMotion() ? reveal : (el) => io.observe(el)
      if (root.matches?.('[data-reveal]:not([data-in])')) show(root)
      root.querySelectorAll?.('[data-reveal]:not([data-in])').forEach(show)
    }
    const onCalm = () => watch(document.body)
    const onIntroEnd = () => {
      held.forEach(reveal)
      held.clear()
    }
    window.addEventListener('sonar:gerak', onCalm)
    window.addEventListener('sonar:intro-selesai', onIntroEnd)
    watch(document.body)
    const mo = new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) watch(n)
    })
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
      window.removeEventListener('sonar:gerak', onCalm)
      window.removeEventListener('sonar:intro-selesai', onIntroEnd)
    }
  }, [])
}

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

// Angka yang bergerak mulus ke nilai barunya, seperti jarum alat ukur kedalaman.
export function useTween(target, { duration = 900, from, delay = 0 } = {}) {
  const goal = Number(target) || 0
  const [value, setValue] = useState(from ?? goal)
  const shown = useRef(from ?? goal)
  useEffect(() => {
    const start = shown.current
    if (start === goal) return
    if (prefersReducedMotion()) {
      shown.current = goal
      setValue(goal)
      return
    }
    let raf = 0
    let t0 = null
    const timer = setTimeout(() => {
      const tick = (now) => {
        if (t0 == null) t0 = now
        const p = Math.min(1, (now - t0) / duration)
        const v = start + (goal - start) * easeOutCubic(p)
        shown.current = v
        setValue(v)
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelAnimationFrame(raf)
    }
  }, [goal, duration, delay])
  return value
}

// Angka acak tapi tetap untuk id yang sama (jeda & irama gerak tiap pelampung berbeda).
export function hashOf(id) {
  let h = 0
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}
