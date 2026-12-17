import { Link } from 'react-router'
import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { isConfigured } from '../lib/supabase.js'
import { errorMessage } from '../lib/format.js'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-colors ' +
  'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50'
const VARIANTS = {
  primary: 'bg-abyss-900 text-white hover:bg-abyss-800',
  sonar: 'bg-sonar-400 text-abyss-950 hover:bg-sonar-300',
  ghost: 'bg-white text-ink ring-1 ring-line hover:bg-foam',
  danger: 'bg-white text-danger ring-1 ring-[#f3c4b6] hover:bg-[#fff4ef]',
  dark: 'bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15',
}
const SIZES = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-4 text-sm', lg: 'h-12 px-5 text-base' }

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

export function Card({ className = '', children, as: Tag = 'div', ...props }) {
  return (
    <Tag className={`rounded-2xl bg-white shadow-[0_1px_2px_rgb(6_26_46/0.05)] ring-1 ring-line ${className}`} {...props}>
      {children}
    </Tag>
  )
}

export function SonarLoader({ label = 'Memuat…' }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-sm text-ink-2" role="status">
      <span className="relative flex size-10 items-center justify-center">
        <span className="absolute inset-0 animate-sonar-ping rounded-full border-2 border-sonar-400" />
        <span className="size-3 rounded-full bg-sonar-500" />
      </span>
      {label}
    </div>
  )
}

export function ErrorNote({ error, onRetry, className = '' }) {
  return (
    <div className={`flex items-start gap-3 rounded-xl bg-[#fff4ef] p-3 text-sm text-danger ring-1 ring-[#f3c4b6] ${className}`} role="alert">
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

export function EmptyState({ title, text, action, icon: Icon }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {Icon && <Icon className="mb-3 size-8 text-ink-2" aria-hidden="true" />}
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-2">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ConfigBanner() {
  if (isConfigured) return null
  return (
    <div className="bg-[#fff6dc] px-4 py-2 text-center text-xs text-[#7a5300]">
      Supabase belum dikonfigurasi. Isi <code className="font-mono">VITE_SUPABASE_URL</code> dan{' '}
      <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> di <code className="font-mono">.env.local</code>.
    </div>
  )
}

export function SectionTitle({ eyebrow, title, children, className = '', dark = false }) {
  return (
    <div className={className}>
      {eyebrow && (
        <p className={`text-xs font-bold tracking-[0.14em] uppercase ${dark ? 'text-sonar-300' : 'text-sonar-700'}`}>{eyebrow}</p>
      )}
      <h2 className={`mt-2 text-2xl font-extrabold tracking-tight md:text-3xl ${dark ? 'text-white' : ''}`}>{title}</h2>
      {children && <p className={`mt-2 max-w-2xl ${dark ? 'text-white/70' : 'text-ink-2'}`}>{children}</p>}
    </div>
  )
}
