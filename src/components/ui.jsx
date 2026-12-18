import { Link } from 'react-router'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { isConfigured } from '../lib/supabase.js'
import { errorMessage, nf } from '../lib/format.js'
import { prefersReducedMotion, useInView, useTween } from '../lib/motion.js'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition duration-150 active:translate-y-px ' +
  'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50'
// primary = oranye pelampung dengan teks gelap (kontras 5,8:1), seperti rambu perbaikan jalan.
const VARIANTS = {
  primary: 'bg-sonar-400 text-abyss-950 hover:bg-sonar-500',
  sonar: 'bg-sonar-400 text-abyss-950 hover:bg-sonar-500',
  ink: 'bg-ink text-deep-900 hover:bg-white',
  ghost: 'bg-transparent text-ink border border-ink/25 hover:border-ink/70 hover:bg-ink/5',
  danger: 'bg-transparent text-danger border border-danger/40 hover:border-danger',
  dark: 'bg-transparent text-white border border-white/35 hover:border-white',
}
const SIZES = { sm: 'h-9 px-3 text-[15px]', md: 'h-11 px-4 text-base', lg: 'h-12 px-5 text-[17px]' }

// Aksi sekunder berupa teks bergaris bawah (bagikan, salin, pantau).
export const textAction =
  'inline-flex items-center gap-1.5 font-semibold underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink'

// Kolom isian: garis tepi tegas, teks 16px (iOS tidak memperbesar halaman saat fokus).
export const inputClass =
  'w-full rounded-md border border-ink/25 bg-deep-850 px-3 text-[16px] text-ink placeholder:text-ink-2/80 hover:border-ink/50 focus:border-ink'

export function Button({ variant = 'primary', size = 'md', loading = false, className = '', to, children, ...props }) {
  const cls = `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`
  const content = (
    <>
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {content}
      </Link>
    )
  }
  return (
    <button type="button" className={cls} {...props} disabled={loading || props.disabled}>
      {content}
    </button>
  )
}

export function SonarLoader({ label = 'Memuat…' }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-[15px] text-ink-2" role="status">
      <span className="relative flex size-10 items-center justify-center">
        <span className="absolute inset-0 animate-sonar-ping rounded-full border-2 border-zone-senja" />
        <span className="size-3 rounded-full bg-sonar-400" />
      </span>
      {label}
    </div>
  )
}

export function ErrorNote({ error, onRetry, className = '' }) {
  return (
    <div className={`flex items-start gap-3 rounded-md border border-danger/30 bg-danger/10 p-3 text-[15px] text-danger ${className}`} role="alert">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="flex-1">
        <p>{errorMessage(error)}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="mt-1 font-semibold underline underline-offset-2">
            Coba lagi
          </button>
        )}
      </div>
    </div>
  )
}

// headingAs: elemen judul. Bawaan p (di dalam daftar); halaman yang isinya hanya EmptyState memakai h1.
export function EmptyState({ title, text, action, icon: Icon, headingAs: Title = 'p' }) {
  return (
    <div className="rise-in flex flex-col items-center px-6 py-14 text-center">
      {Icon && <Icon className="mb-3 size-8 text-ink-2" aria-hidden="true" />}
      <Title className="font-display text-[22px] leading-tight font-bold">{title}</Title>
      {text && <p className="mt-1.5 max-w-sm text-[15px] text-ink-2">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ConfigBanner() {
  if (isConfigured) return null
  return (
    <div className="bg-st-warn/15 px-4 py-2 text-center text-[13px] text-[#f3c55a]">
      Supabase belum dikonfigurasi. Isi <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> di <code className="font-mono">.env.local</code>.
    </div>
  )
}

// Angka yang berhitung naik saat pertama terlihat. Lebarnya dipesan dengan teks akhir (tak terlihat),
// jadi kalimat di sekitarnya tidak bergeser selama angka berjalan.
export function CountUp({ value, format = (v) => nf.format(Math.round(v)), final = format, duration = 1400, delay = 0 }) {
  const [ref, inView] = useInView({ threshold: 0.5 })
  const goal = Number(value) || 0
  const target = inView || prefersReducedMotion() ? goal : 0
  const shown = useTween(target, { from: 0, duration, delay })
  const done = target === goal && shown === goal
  return (
    <span ref={ref} className="relative inline-block tabular-nums">
      <span className="invisible" aria-hidden="true">
        {final(goal)}
      </span>
      <span className="absolute inset-y-0 left-0 whitespace-nowrap">{done ? final(goal) : format(shown)}</span>
    </span>
  )
}
