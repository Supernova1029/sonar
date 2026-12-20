import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, isConfigured } from './supabase.js'

// Memuat data async dengan status loading/error. reload(true) = muat ulang diam-diam
// (tanpa spinner), dipakai saat ada pembaruan realtime.
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const seq = useRef(0)

  // deps sengaja diteruskan dari pemanggil (seperti useEffect), jadi tidak bisa diperiksa otomatis.
  const run = useCallback(async (silent = false) => {
    const id = ++seq.current
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fn()
      if (id === seq.current) setState({ data, error: null, loading: false })
    } catch (error) {
      if (id === seq.current) setState((s) => ({ data: silent ? s.data : null, error, loading: false }))
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    run()
  }, [run])

  return { ...state, reload: run }
}

// Dengarkan perubahan tabel laporan secara realtime (status diubah petugas,
// dukungan bertambah, laporan baru). Callback dipanggil dengan jeda singkat.
export function useRealtimeReports(onChange) {
  const cb = useRef(onChange)
  useEffect(() => {
    cb.current = onChange
  })

  useEffect(() => {
    if (!isConfigured) return
    let timer
    const channel = supabase
      .channel(`reports-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => {
        clearTimeout(timer)
        timer = setTimeout(() => cb.current?.(), 400)
      })
      .subscribe()
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [])
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// true selama media query cocok (mis. layar sempit), ikut berubah saat jendela diubah ukurannya.
export function useMediaQuery(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setMatch(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [query])
  return match
}
