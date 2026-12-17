import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && key)

export const supabase = createClient(url || 'http://localhost:54321', key || 'belum-dikonfigurasi', {
  auth: { persistSession: true, autoRefreshToken: true },
})

// Petugas memakai klien & penyimpanan sesi sendiri, jadi login petugas di
// perangkat yang sama tidak menghapus identitas anonim warga (Laporanku tetap ada).
let officerClient = null
export function getOfficerClient() {
  if (!officerClient) {
    officerClient = createClient(url || 'http://localhost:54321', key || 'belum-dikonfigurasi', {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'sonar-petugas-auth' },
    })
  }
  return officerClient
}

export async function getSession() {
  const { data } = await supabase.auth.getSession()
  return data.session
}

// Warga tidak perlu membuat akun. Sesi anonim baru dibuat saat dibutuhkan
// (mengirim laporan / mendukung) lalu disimpan di browser, sehingga satu
// perangkat = satu identitas dan dukungan ganda bisa ditolak database.
let pendingSignIn = null

export async function ensureSession() {
  const session = await getSession()
  if (session) return session
  if (!pendingSignIn) {
    pendingSignIn = supabase.auth
      .signInAnonymously()
      .then(({ data, error }) => {
        if (error) throw error
        return data.session
      })
      .finally(() => {
        pendingSignIn = null
      })
  }
  return pendingSignIn
}
