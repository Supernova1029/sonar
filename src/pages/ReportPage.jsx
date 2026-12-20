import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import L from 'leaflet'
import { Circle, MapContainer, Marker, Tooltip, ZoomControl, useMap, useMapEvents } from 'react-leaflet'
import { ArrowRight, Camera, Check, CircleCheck, LocateFixed, Radar, ThumbsUp, Users, X } from 'lucide-react'
import { CATEGORIES, CategoryIcon } from '../lib/categories.jsx'
import { BaseTiles, DEFAULT_CENTER, SCAN_RADIUS, meIcon, pinIcon } from '../lib/map.jsx'
import { createReport, myRelations, sonarScan, supportReport, uploadPhoto } from '../lib/api.js'
import { ensureSession } from '../lib/supabase.js'
import { compressPhoto } from '../lib/image.js'
import { formatDistance, nf, timeAgo } from '../lib/format.js'
import { wait } from '../lib/hooks.js'
import { prefersReducedMotion, useTween } from '../lib/motion.js'
import { SUPPORT_METERS, formatDepth } from '../lib/depth.js'
import { StatusBadge } from '../lib/status.jsx'
import { Button, ErrorNote, inputClass } from '../components/ui.jsx'
import { CodeChip, ZoneBadge } from '../components/badges.jsx'
import DepthMeter from '../components/DepthMeter.jsx'
import ReportPhoto from '../components/ReportPhoto.jsx'
import ShareActions from '../components/ShareActions.jsx'
import PhotoGuess from '../components/PhotoGuess.jsx'
import PhotoHint from '../components/PhotoHint.jsx'
import Dictate from '../components/Dictate.jsx'

const MIN_SCAN_MS = 1400 // animasi sonar minimal terlihat sekian lama
const PULSE_MS = 1400

export default function ReportPage() {
  const [pin, setPin] = useState(null)
  const [accuracy, setAccuracy] = useState(null)
  const [geo, setGeo] = useState('idle') // idle | locating | ok | denied
  const [category, setCategory] = useState(null)
  const [aiPick, setAiPick] = useState(null) // kategori yang dipilih lewat "Tebak dari foto"
  const [photo, setPhoto] = useState(null) // dipakai bersama oleh tebakan AI dan formulir
  const [scan, setScan] = useState({ state: 'idle', results: [], error: null })
  const [phase, setPhase] = useState('setup') // setup | decide | form | supported | done
  const [supported, setSupported] = useState(null)
  const [done, setDone] = useState(null)

  // Di layar kecil hasil Sonar muncul di bawah kategori: gulir otomatis ke sana.
  const panelRef = useRef(null)
  useEffect(() => {
    if (phase !== 'decide' && phase !== 'form') return
    if (!window.matchMedia('(max-width: 1023px)').matches) return
    const smooth = !prefersReducedMotion()
    panelRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
  }, [phase])

  // true bila warga sudah menandai titik sendiri: hasil GPS yang datang belakangan tidak boleh menimpanya.
  const userPinned = useRef(false)

  const locate = useCallback((fromButton = false) => {
    if (!('geolocation' in navigator)) {
      setGeo('denied')
      return
    }
    if (fromButton) userPinned.current = false
    setGeo('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo('ok')
        if (userPinned.current) return
        setPin({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setAccuracy(pos.coords.accuracy)
      },
      () => setGeo('denied'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    )
  }, [])

  useEffect(() => {
    locate()
  }, [locate])

  // Saran kualitas foto (gelap / terang / buram), dihitung sekali per foto di perangkat warga.
  const [quality, setQuality] = useState(null)
  useEffect(() => {
    if (!photo) return
    let alive = true
    import('../lib/photo-check.js')
      .then(({ checkPhoto }) => checkPhoto(photo))
      .then((issue) => alive && setQuality({ file: photo, issue }))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [photo])
  // Foto lampu jalan mati wajar diambil malam hari: jangan minta foto yang lebih terang.
  const photoIssue =
    quality?.file === photo && !(quality.issue === 'gelap' && category === 'penerangan') ? quality.issue : null

  // Setiap kali titik atau kategori berubah, Sonar memindai ulang radius 100 m.
  useEffect(() => {
    if (!pin || !category) return
    let cancelled = false
    setScan({ state: 'scanning', results: [], error: null })
    setPhase('setup')
    const timer = setTimeout(async () => {
      try {
        const [results] = await Promise.all([sonarScan(pin.lat, pin.lng, SCAN_RADIUS), wait(MIN_SCAN_MS)])
        if (cancelled) return
        // Kategori yang sama didahulukan, lalu yang paling dekat.
        const sorted = [...(results ?? [])].sort(
          (a, b) => (b.category === category) - (a.category === category) || a.distance_m - b.distance_m,
        )
        setScan({ state: 'done', results: sorted, error: null })
        setPhase(sorted.length ? 'decide' : 'form')
      } catch (error) {
        if (!cancelled) setScan({ state: 'error', results: [], error })
      }
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [pin, category])

  function movePin(latlng) {
    userPinned.current = true
    setPin({ lat: latlng.lat, lng: latlng.lng })
    setAccuracy(null)
  }

  function chooseCategory(id, byAi = false) {
    setCategory(id)
    setAiPick(byAi ? id : null)
  }

  // Foto dihapus atau diganti: lencana "AI" milik foto lama dilepas. Kategorinya tetap terpilih
  // (mengosongkannya bisa memutus formulir yang sedang diisi); bila yakin, tebakan foto baru memilih ulang.
  function changePhoto(file) {
    setPhoto(file)
    setAiPick(null)
  }

  function reset() {
    setCategory(null)
    setAiPick(null)
    setPhoto(null)
    setScan({ state: 'idle', results: [], error: null })
    setPhase('setup')
    setSupported(null)
    setDone(null)
  }

  if (phase === 'done' && done)
    return <DonePanel result={done} label={CATEGORIES.find((c) => c.id === category)?.label ?? 'kerusakan'} onAgain={reset} />
  if (phase === 'supported' && supported) return <SupportedPanel report={supported} onAgain={reset} />

  const steps = [
    { label: 'Titik lokasi', ok: !!pin },
    { label: 'Kategori', ok: !!category },
    { label: 'Deteksi Sonar', ok: scan.state === 'done' },
    { label: 'Foto & kirim', ok: false },
  ]

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 md:px-6 md:py-10">
      <header>
        <h1 data-reveal="title" className="text-[40px] leading-[1.02] font-bold md:text-[52px]">
          Laporkan kerusakan
        </h1>
        <p data-reveal="up" style={{ '--d': '150ms' }} className="mt-2 max-w-[40rem] text-[17px] text-ink-2">
          Tidak perlu membuat akun. Sebelum laporanmu terkirim, Sonar memeriksa apakah kerusakan yang sama sudah dilaporkan warga lain.
        </p>
        <ol data-reveal="list" style={{ '--d': '250ms' }} className="mt-6 grid grid-cols-4 gap-2" aria-label="Langkah melapor">
          {steps.map((st, i) => (
            <li key={st.label}>
              {/* Bilah langkah terisi dari kiri begitu langkahnya selesai */}
              <span className="block h-1.5 overflow-hidden bg-line" aria-hidden="true">
                <span
                  className={`block h-full origin-left bg-ink transition-transform duration-500 ease-out ${st.ok ? 'scale-x-100' : 'scale-x-0'}`}
                />
              </span>
              <span className={`mt-2 flex items-center gap-1.5 text-[14px] leading-tight md:text-[15px] ${st.ok ? 'font-semibold text-ink' : 'text-ink-2'}`}>
                {st.ok ? <Check className="size-4 shrink-0 text-st-good" aria-label="selesai" /> : <span className="tabular-nums">{i + 1}.</span>}
                {st.label}
              </span>
            </li>
          ))}
        </ol>
      </header>

      <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* ---------- Peta & titik ---------- */}
        <div
          data-reveal="up"
          style={{ '--d': '200ms' }}
          className="overflow-hidden rounded-lg border border-line lg:sticky lg:top-20 lg:self-start"
        >
          <div className="relative h-[46dvh] min-h-72 lg:h-[560px]">
            <MapContainer center={DEFAULT_CENTER} zoom={17} zoomControl={false} className="h-full w-full">
              <BaseTiles />
              <ZoomControl position="topright" />
              <PinPicker onPick={movePin} />
              <Recenter pin={pin} />
              {pin && (
                <>
                  <Circle
                    center={[pin.lat, pin.lng]}
                    radius={SCAN_RADIUS}
                    pathOptions={{ color: '#e6eff5', weight: 1.5, opacity: 0.6, dashArray: '5 6', fillColor: '#6fbbdc', fillOpacity: 0.1 }}
                  />
                  <SonarPulse center={pin} active={scan.state === 'scanning'} />
                  <Marker
                    position={[pin.lat, pin.lng]}
                    icon={meIcon}
                    title="Titik laporanmu (bisa digeser)"
                    draggable
                    eventHandlers={{ dragend: (e) => movePin(e.target.getLatLng()) }}
                  />
                </>
              )}
              {scan.state === 'done' &&
                scan.results.map((r) => (
                  <Marker key={r.id} position={[r.lat, r.lng]} icon={pinIcon(r.depth_m, r.status)} title={`${r.category_label} (${r.code})`}>
                    <Tooltip permanent direction="top" className="sonar-distance">
                      {formatDistance(r.distance_m)}
                    </Tooltip>
                  </Marker>
                ))}
            </MapContainer>
            <div className="pointer-events-none absolute top-3 left-3 z-[1000] max-w-[75%]">
              <MapStatus pin={pin} geo={geo} accuracy={accuracy} scan={scan} category={category} />
            </div>
            <div className="absolute bottom-6 left-3 z-[1000]">
              <Button size="sm" variant="ghost" onClick={() => locate(true)} loading={geo === 'locating'}>
                <LocateFixed className="size-4" aria-hidden="true" />
                Lokasiku
              </Button>
            </div>
          </div>
          <p className="border-t border-line px-4 py-3 text-[14px] text-ink-2">
            Ketuk peta atau geser pin oranye ke titik kerusakan. Lingkaran putus-putus adalah radius pemindaian {SCAN_RADIUS} m.
          </p>
        </div>

        {/* ---------- Kategori & langkah berikutnya ---------- */}
        <div className="space-y-5">
          <section>
            <h2 data-reveal="title" style={{ '--d': '250ms' }} className="text-[26px] leading-tight font-bold">
              Apa yang rusak?
            </h2>
            <div data-reveal="up" style={{ '--d': '300ms' }}>
              {/* Saat formulir terbuka, saran foto cukup tampil sekali: di formulir, dekat tombol kirim. */}
              <PhotoGuess photo={photo} onPhoto={changePhoto} onCategory={chooseCategory} hint={phase === 'form' ? null : photoIssue} />
            </div>
            {!photo && (
              <p data-reveal="up" style={{ '--d': '330ms' }} className="mt-4 text-[14px] text-ink-2">
                Atau pilih sendiri:
              </p>
            )}
            {/* Tombol dibungkus div: transisi warna tombol tidak boleh menimpa transisi kemunculan */}
            <div data-reveal="list" style={{ '--d': '350ms' }} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              {CATEGORIES.map((c) => {
                const active = category === c.id
                const byAi = active && aiPick === c.id
                return (
                  <div key={c.id}>
                    <button
                      type="button"
                      onClick={() => chooseCategory(c.id)}
                      aria-pressed={active}
                      className={`relative flex size-full min-h-12 items-center gap-2.5 rounded-md border px-3 py-2.5 text-left text-[15px] font-medium transition-colors ${
                        active ? 'border-ink bg-ink text-deep-900' : 'border-line bg-deep-850 hover:border-ink/50'
                      }`}
                    >
                      <CategoryIcon id={c.id} className={`size-5 shrink-0 ${active ? 'text-sonar-400' : 'text-ink'}`} />
                      <span className="leading-tight">{c.short}</span>
                      {byAi && (
                        <>
                          <span className="tile-ping" aria-hidden="true" />
                          <span
                            className="ml-auto rounded-[3px] bg-sonar-400 px-1 py-0.5 text-[11px] leading-none font-bold text-abyss-950"
                            title="Dipilih dari tebakan AI"
                          >
                            AI
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          {scan.state === 'error' && <ErrorNote error={scan.error} onRetry={() => setPin((p) => (p ? { ...p } : p))} />}

          <div ref={panelRef} className="scroll-mt-20 empty:hidden">
            {phase === 'decide' && (
              <DecidePanel
                results={scan.results}
                category={category}
                onSupported={(r) => {
                  setSupported(r)
                  setPhase('supported')
                }}
                onContinue={() => setPhase('form')}
              />
            )}

            {phase === 'form' && (
              <ReportForm
                pin={pin}
                category={category}
                photo={photo}
                onPhoto={changePhoto}
                photoIssue={photoIssue}
                firstHere={scan.results.length === 0}
                onDone={(res) => {
                  setDone(res)
                  setPhase('done')
                }}
              />
            )}
          </div>

          {phase === 'setup' && scan.state !== 'scanning' && (
            <p className="rise-in rounded-md border border-dashed border-ink/25 p-4 text-[15px] text-ink-2" style={{ '--d': '600ms' }}>
              {!pin ? 'Tandai titik kerusakan di peta' : 'Pilih kategori kerusakan'} untuk memulai deteksi Sonar.
            </p>
          )}
          {scan.state === 'scanning' && (
            <p className="rise-in flex items-center gap-3 rounded-md border border-line bg-deep-800 p-4 text-[15px] text-ink">
              <Radar className="size-5 animate-spin text-sonar-400 [animation-duration:2s]" aria-hidden="true" />
              Sonar memindai laporan dalam radius {SCAN_RADIUS} m…
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------- Komponen peta ---------- */

function PinPicker({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng) })
  return null
}

function Recenter({ pin }) {
  const map = useMap()
  useEffect(() => {
    if (pin) map.flyTo([pin.lat, pin.lng], Math.max(map.getZoom(), 17), { duration: 0.5 })
  }, [pin, map])
  return null
}

// Gelombang sonar: tiga lingkaran (dalam meter, bukan piksel) memancar dari titik.
function SonarPulse({ center, active }) {
  const map = useMap()
  useEffect(() => {
    if (!active) return
    if (prefersReducedMotion()) return
    const rings = [0, 1, 2].map(() =>
      L.circle([center.lat, center.lng], { radius: 1, color: '#ff5a1f', weight: 2.5, fill: false, interactive: false }).addTo(map),
    )
    const start = performance.now()
    let raf
    const tick = (now) => {
      const t = (now - start) / PULSE_MS
      rings.forEach((ring, i) => {
        const p = (t + i / 3) % 1
        ring.setRadius(Math.max(1, p * SCAN_RADIUS))
        ring.setStyle({ opacity: (1 - p) * 0.9 })
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      rings.forEach((r) => r.remove())
    }
  }, [active, center, map])
  return null
}

function MapStatus({ pin, geo, accuracy, scan }) {
  let text = null
  if (!pin && geo === 'locating') text = 'Mencari lokasimu… atau ketuk peta.'
  else if (!pin && geo === 'denied') text = 'Izin lokasi tidak tersedia — ketuk peta untuk menandai titik.'
  else if (!pin) text = 'Ketuk peta untuk menandai titik kerusakan.'
  else if (scan.state === 'scanning') text = `Memindai radius ${SCAN_RADIUS} m…`
  else if (scan.state === 'done')
    text = scan.results.length ? `${scan.results.length} laporan serupa terdeteksi` : 'Tidak ada laporan serupa di sekitar'
  else if (accuracy && accuracy > 40) text = `Akurasi GPS ±${Math.round(accuracy)} m — geser pin bila kurang tepat.`
  if (!text) return null
  return (
    <span key={text} className="rise-in inline-flex items-center gap-2 rounded-[4px] bg-deep-950/90 px-2.5 py-1.5 text-[14px] font-medium text-white">
      {scan.state === 'scanning' && <span className="size-2 animate-pulse rounded-full bg-sonar-400" aria-hidden="true" />}
      {text}
    </span>
  )
}

/* ---------- Panel: laporan serupa ditemukan ---------- */

function DecidePanel({ results, category, onSupported, onContinue }) {
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)
  // Laporan yang sudah dikirim/didukung dari perangkat ini tidak perlu didukung lagi.
  const [relations, setRelations] = useState(() => new Map())
  useEffect(() => {
    let active = true
    myRelations()
      .then((m) => active && setRelations(m))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [results])

  async function support(r) {
    setBusyId(r.id)
    setError(null)
    try {
      const count = await supportReport(r.id)
      onSupported({ ...r, support_count: count, prev_support_count: r.support_count })
    } catch (e) {
      setError(e)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="rise-in rounded-lg border-2 border-ink p-4 md:p-5">
      <h2 className="text-[28px] leading-[1.05] font-bold">
        Sonar menemukan {results.length} laporan dalam {SCAN_RADIUS} m
      </h2>
      <p className="mt-2 text-[16px] text-ink-2">
        Kalau salah satunya kerusakan yang sama, cukup tekan <strong className="text-ink">Dukung</strong>. Laporan itu makin dalam
        dan makin cepat masuk antrean petugas, tanpa laporan ulang.
      </p>

      <ul className="mt-4 border-t border-line">
        {results.map((r, i) => (
          <li key={r.id} className="rise-in border-b border-line py-4" style={{ '--d': `${i * 90}ms` }}>
            <div className="flex gap-3">
              <ReportPhoto path={r.thumb_path || r.photo_path} category={r.category} className="size-16 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <p className="font-display text-[20px] leading-tight font-semibold tabular-nums">{formatDistance(r.distance_m)}</p>
                  <p className="text-[16px] font-semibold">{r.category_label}</p>
                  {r.category === category && (
                    <span className="rounded-[3px] bg-sonar-200 px-1.5 text-[12px] font-semibold text-abyss-950">kategori sama</span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[14px] text-ink-2">{r.description || 'Tanpa keterangan'}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-2">
                  <ZoneBadge depth={r.depth_m} />
                  {r.status === 'diproses' && <StatusBadge status="diproses" />}
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" aria-hidden="true" />
                    {1 + r.support_count} warga
                  </span>
                  <span>{timeAgo(r.created_at)}</span>
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              {relations.has(r.id) ? (
                <span className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-line text-[15px] font-semibold">
                  <Check className="size-4 text-st-good" aria-hidden="true" />
                  {relations.get(r.id) === 'pelapor' ? 'Ini laporanmu' : 'Sudah kamu dukung'}
                </span>
              ) : (
                <Button
                  size="sm"
                  variant={r.category === category ? 'primary' : 'ghost'}
                  className="flex-1"
                  loading={busyId === r.id}
                  disabled={!!busyId}
                  onClick={() => support(r)}
                >
                  <ThumbsUp className="size-4" aria-hidden="true" />
                  {r.category === category ? 'Dukung, ini kerusakan yang sama' : 'Dukung laporan ini'}
                </Button>
              )}
              <Button size="sm" variant="ghost" to={`/laporan/${r.code}`}>
                Lihat
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {error && <ErrorNote error={error} className="mt-3" />}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] text-ink-2">Bukan kerusakan yang sama?</p>
        <Button variant="ghost" onClick={onContinue}>
          Buat laporan baru
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </section>
  )
}

/* ---------- Panel: formulir foto & keterangan ---------- */

function ReportForm({ pin, category, photo, onPhoto, photoIssue, firstHere, onDone }) {
  const [description, setDescription] = useState('')
  const [interim, setInterim] = useState('') // teks dikte yang belum final
  const addSpoken = (text) => setDescription((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text).slice(0, 500))
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState('')
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    if (!photo || !pin || !category) return
    setBusy(true)
    setError(null)
    try {
      setStage('Mengompres foto…')
      const { full, thumb } = await compressPhoto(photo)
      setStage('Mengunggah foto…')
      await ensureSession() // satu sesi untuk kedua unggahan
      const [photoPath, thumbPath] = await Promise.all([uploadPhoto(full, 'foto'), uploadPhoto(thumb, 'thumb')])
      setStage('Menyimpan laporan…')
      const res = await createReport({ category, description, lat: pin.lat, lng: pin.lng, photoPath, thumbPath })
      onDone(res)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rise-in rounded-lg border border-line p-4 md:p-5">
      {firstHere && (
        <p className="mb-5 flex gap-2 rounded-md bg-st-good/15 p-3 text-[15px] text-ink">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-st-good" aria-hidden="true" />
          Sonar tidak menemukan laporan serupa dalam {SCAN_RADIUS} m. Kamu yang pertama melapor di titik ini.
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <PhotoField file={photo} onChange={onPhoto} issue={photoIssue} />
        <div>
          <div className="flex items-start justify-between gap-3">
            <label htmlFor="keterangan" className="text-[15px] font-semibold">
              Keterangan <span className="font-normal text-ink-2">(opsional)</span>
            </label>
            <Dictate onText={addSpoken} onInterim={setInterim} />
          </div>
          <textarea
            id="keterangan"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Contoh: lubang ±50 cm di lajur kiri, sering bikin motor oleng saat hujan."
            className={`${inputClass} mt-2 resize-y py-2.5`}
          />
          <div className="mt-1 flex justify-between gap-3 text-[13px] text-ink-2">
            <span className="min-w-0 italic" aria-live="polite">
              {interim && `“${interim}…”`}
            </span>
            <span className="shrink-0 tabular-nums">{description.length}/500</span>
          </div>
        </div>
        {error && <ErrorNote error={error} />}
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!photo}>
          {busy ? stage : 'Kirim laporan'}
        </Button>
        {!photo && <p className="text-center text-[14px] text-ink-2">Tambahkan foto dulu untuk mengirim.</p>}
      </form>
    </section>
  )
}

function PhotoField({ file, onChange, issue = null }) {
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

  return (
    <div>
      <span className="text-[15px] font-semibold">
        Foto kerusakan <span className="text-danger">*</span>
      </span>
      {url ? (
        <div className="relative mt-2 overflow-hidden rounded-md">
          <img src={url} alt="Pratinjau foto kerusakan" className="max-h-72 w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute top-2 right-2 rounded-[4px] bg-deep-950/80 p-1.5 text-white hover:bg-deep-950"
            aria-label="Hapus foto"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <label className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-ink/25 bg-deep-850 px-4 py-8 text-center text-[15px] text-ink-2 transition-colors hover:border-ink">
          <Camera className="size-7 text-ink" aria-hidden="true" />
          <span>
            <b className="text-ink">Ambil atau pilih foto</b>
            <br />
            Otomatis dikompres &amp; data lokasi di foto dihapus
          </span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
        </label>
      )}
      {url && <PhotoHint issue={issue} className="mt-2" />}
    </div>
  )
}

/* ---------- Layar hasil ---------- */

function SupportedPanel({ report, onAgain }) {
  // Tambahan kedalaman dari satu dukungan: bobot × 400 m × (ln(1 + sesudah) − ln(1 + sebelum)).
  const weight = CATEGORIES.find((c) => c.id === report.category)?.weight ?? 1
  const now = Number(report.support_count) || 0
  const prev = Number(report.prev_support_count ?? now - 1)
  const before = Number(report.depth_m) || 0
  const delta = weight * SUPPORT_METERS * (Math.log(1 + now) - Math.log(1 + Math.max(0, prev)))
  const after = before + delta
  const shown = useTween(after, { from: before, duration: 1300, delay: 350 })

  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-12 md:py-20">
      <p data-reveal="up" className="flex items-center gap-2 text-[16px] font-semibold">
        <ThumbsUp className="size-5 text-st-good" aria-hidden="true" />
        Satu laporan dobel berhasil dicegah
      </p>
      <h1 data-reveal="title" style={{ '--d': '100ms' }} className="mt-3 text-[44px] leading-[1.02] font-bold md:text-[56px]">
        Dukunganmu tercatat.
      </h1>
      <p data-reveal="up" style={{ '--d': '220ms' }} className="mt-4 text-[17px] leading-relaxed text-ink-2">
        Laporan <strong className="text-ink">{report.category_label}</strong> kini didukung{' '}
        <strong className="text-ink">{nf.format(1 + now)} warga</strong>. Kedalamannya bertambah, jadi posisinya di antrean
        petugas ikut naik.
      </p>
      <div
        data-reveal="up"
        style={{ '--d': '300ms' }}
        className="mt-8 grid grid-cols-[minmax(0,1fr)_120px] items-center gap-6 border-y border-line py-6"
      >
        <div className="min-w-0">
          <p className="text-[15px] text-ink-2">Kedalaman laporan ini</p>
          <p className="mt-1 font-display text-[52px] leading-none font-bold tabular-nums">{formatDepth(shown)}</p>
          {delta >= 1 && (
            <p
              className="pop-in mt-3 inline-flex items-baseline gap-1.5 rounded-[4px] bg-sonar-400 px-2 py-1 text-abyss-950"
              style={{ '--d': '1100ms' }}
            >
              <span className="font-display text-[20px] leading-none font-bold tabular-nums">+{nf.format(Math.round(delta))} m</span>
              <span className="text-[14px] font-semibold">dari dukunganmu</span>
            </p>
          )}
        </div>
        <DepthMeter depth={after} from={before} height={210} delay={350} compact />
      </div>
      <div data-reveal="up" style={{ '--d': '380ms' }}>
        <CodeChip code={report.code} size="lg" className="mt-6" />
      </div>
      <div data-reveal="up" style={{ '--d': '450ms' }} className="mt-8 flex flex-wrap gap-3">
        <Button to={`/laporan/${report.code}`} size="lg">
          Pantau laporan ini
        </Button>
        <Button variant="ghost" size="lg" onClick={onAgain}>
          Lapor kerusakan lain
        </Button>
      </div>
      <div data-reveal="up" style={{ '--d': '520ms' }} className="mt-8 border-t border-line pt-5">
        <p className="text-[15px] text-ink-2">Ajak tetangga yang juga terdampak untuk ikut mendukung laporan ini.</p>
        <ShareActions code={report.code} label={report.category_label} className="mt-3" />
      </div>
    </div>
  )
}

function DonePanel({ result, label, onAgain }) {
  return (
    <div className="mx-auto w-full max-w-[680px] px-4 py-12 md:py-20">
      <p data-reveal="up" className="flex items-center gap-2 text-[16px] font-semibold">
        <CircleCheck className="size-5 text-st-good" aria-hidden="true" />
        Laporan terkirim, status awal Diterima
      </p>
      <h1 data-reveal="title" style={{ '--d': '100ms' }} className="mt-3 text-[44px] leading-[1.02] font-bold md:text-[56px]">
        Simpan kode lacak ini.
      </h1>
      <p data-reveal="up" style={{ '--d': '220ms' }} className="mt-4 text-[17px] leading-relaxed text-ink-2">
        Dengan kode ini kamu bisa memantau laporanmu dari perangkat mana pun, tanpa akun.
      </p>
      <div data-reveal="up" style={{ '--d': '300ms' }}>
        <CodeChip code={result.code} size="lg" className="mt-6" />
      </div>
      <div data-reveal="up" style={{ '--d': '380ms' }} className="mt-8 flex flex-wrap gap-3">
        <Button to={`/laporan/${result.code}`} size="lg">
          Pantau laporanku
        </Button>
        <Button variant="ghost" size="lg" onClick={onAgain}>
          Lapor kerusakan lain
        </Button>
      </div>
      <div data-reveal="up" style={{ '--d': '440ms' }} className="mt-8 border-t border-line pt-5">
        <p className="text-[15px] text-ink-2">
          Ajak warga lain yang terdampak untuk menekan Dukung. Makin banyak dukungan, makin dalam laporanmu dan makin cepat
          ditangani.
        </p>
        <ShareActions code={result.code} label={label} className="mt-3" />
      </div>
      <p data-reveal="up" style={{ '--d': '500ms' }} className="mt-6 text-[15px] text-ink-2">
        Laporanmu juga tersimpan di{' '}
        <Link to="/laporanku" className="font-semibold text-ink underline underline-offset-4">
          Laporanku
        </Link>{' '}
        di perangkat ini.
      </p>
    </div>
  )
}
