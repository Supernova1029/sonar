import { useEffect, useRef, useState } from 'react'

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
