import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { BellRing, CircleCheck, RotateCcw, ThumbsUp, Wrench, X } from 'lucide-react'
import { isConfigured, supabase } from '../lib/supabase.js'
import { fetchReportsByCodes, fetchReportsByIds, myRelations } from '../lib/api.js'
import { detect, newsText, useNews, useWatched } from '../lib/kabar.js'

// Memeriksa laporan yang dikirim, didukung, atau dipantau dari perangkat ini: saat aplikasi dibuka,
// saat ada perubahan realtime, saat tab kembali aktif, dan berkala sebagai cadangan bila realtime terputus.
export function StatusWatcher() {
  const watchedKey = useWatched().join(',')
  useEffect(() => {
    if (!isConfigured) return
    let active = true
    let timer = 0
    let running = false
    let again = false
    const check = async () => {
      if (running) {
        again = true
        return
      }
      running = true
      try {
        const relations = await myRelations()
        const codes = watchedKey ? watchedKey.split(',') : []
        const [own, extra] = await Promise.all([
          fetchReportsByIds([...relations.keys()]),
          codes.length ? fetchReportsByCodes(codes) : [],
        ])
        if (active) detect([...own, ...extra.filter((r) => !relations.has(r.id))], relations)
      } catch {
        /* jaringan putus: dicoba lagi pada pemeriksaan berikutnya */
      } finally {
        running = false
        if (again && active) {
          again = false
          check()
        }
      }
    }
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(check, 600)
    }
    check()
    const channel = supabase
      .channel(`kabar-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'reports' }, soon)
      .subscribe()
    const poll = setInterval(check, 45000)
    const onShow = () => !document.hidden && soon()
    document.addEventListener('visibilitychange', onShow)
    return () => {
      active = false
      clearTimeout(timer)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onShow)
      supabase.removeChannel(channel)
    }
  }, [watchedKey])
  return null
}

const STATUS_ICON = { diproses: Wrench, selesai: CircleCheck, diterima: RotateCcw }
const iconOf = (k) => (k.kind === 'dukungan' ? ThumbsUp : k.kind === 'dibuka' ? RotateCcw : (STATUS_ICON[k.status] ?? BellRing))

// Bila Sonar sedang tidak dilihat dan pengguna mengizinkan, kabar juga muncul sebagai notifikasi perangkat.
// tag = id kabar, jadi kabar yang sama dari beberapa tab hanya tampil sekali.
async function notifyDevice(list) {
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => null)
  for (const k of list) {
    const title = `${k.label} · ${k.code}`
    const options = { body: newsText(k), icon: '/favicon.svg', tag: k.id, data: { url: `/laporan/${k.code}` } }
    try {
      if (reg) await reg.showNotification(title, options)
      else new Notification(title, options)
    } catch {
      /* browser menolak: kabar tetap ada di Laporanku */
    }
  }
}

// Kabar baru muncul sebagai pemberitahuan kecil di pojok layar. Kabar lama (sudah ada saat aplikasi
// dibuka) tidak dimunculkan lagi; isinya tetap bisa dibaca di Laporanku.
export function Toasts() {
  const news = useNews()
  const { pathname } = useLocation()
  const seen = useRef(null)
  const [items, setItems] = useState([])

  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(news.map((k) => k.id))
      return
    }
    const fresh = news.filter((k) => !seen.current.has(k.id))
    if (!fresh.length) return
    fresh.forEach((k) => seen.current.add(k.id))
    const recent = fresh.filter((k) => Date.now() - new Date(k.at).getTime() < 120000)
    if (!recent.length) return
    notifyDevice(recent)
    // Di halaman petugas tidak perlu: petugas sendiri yang baru mengubah statusnya.
    if (!pathname.startsWith('/petugas')) setItems((list) => [...recent, ...list].slice(0, 3))
  }, [news, pathname])

  const close = useCallback((id) => setItems((list) => list.filter((k) => k.id !== id)), [])

  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[1500] flex flex-col items-end gap-2 md:inset-x-auto md:right-5 md:bottom-5"
      role="status"
      aria-live="polite"
    >
      {items.map((k) => (
        <Toast key={k.id} item={k} onClose={close} />
      ))}
    </div>
  )
}

function Toast({ item: k, onClose }) {
  useEffect(() => {
    const t = setTimeout(() => onClose(k.id), 9000)
    return () => clearTimeout(t)
  }, [k.id, onClose])
  return (
    <div className="rise-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border border-line bg-deep-800 p-3 pr-2 shadow-[0_10px_30px_rgb(2_9_17/0.55)]">
      <span className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-deep-950">
        <span className="absolute inset-0 animate-sonar-ping rounded-full border-2 border-sonar-400 [animation-iteration-count:2]" aria-hidden="true" />
        {createElement(iconOf(k), { className: 'size-4 text-sonar-300', 'aria-hidden': true })}
      </span>
      <div className="min-w-0 flex-1 text-[14px] leading-snug">
        <p className="font-semibold text-ink">
          {k.label} <span className="font-mono text-[12px] font-medium whitespace-nowrap text-ink-2">{k.code}</span>
        </p>
        <p className="mt-0.5 text-ink-2">{newsText(k)}</p>
        <Link
          to={`/laporan/${k.code}`}
          onClick={() => onClose(k.id)}
          className="mt-1.5 inline-block font-semibold text-ink underline decoration-sonar-400 decoration-2 underline-offset-4"
        >
          Lihat laporan
        </Link>
      </div>
      <button type="button" onClick={() => onClose(k.id)} className="rounded-[4px] p-1 text-ink-2 hover:text-ink" aria-label="Tutup kabar">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

// Izin notifikasi perangkat diminta hanya saat pengguna menekan tombolnya. Service worker kecil
// (tanpa cache) dipasang supaya notifikasi juga bisa tampil di Chrome Android.
export async function enableDeviceNotifications() {
  if (!('Notification' in window)) return 'unsupported'
  const result = await Notification.requestPermission()
  if (result === 'granted' && 'serviceWorker' in navigator) {
    await navigator.serviceWorker.register('/sw.js').catch(() => null)
  }
  return result
}
