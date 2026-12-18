import { supabase, ensureSession, getSession } from './supabase.js'

// Semua penulisan data lewat fungsi database (RPC) yang memeriksa hak akses
// dan validasi di sisi server. Tabel tidak bisa diubah langsung dari browser (RLS).

const FEED_COLUMNS =
  'id, code, category, category_label, weight, description, photo_path, thumb_path, lat, lng, status, ' +
  'support_count, reopen_count, proof_path, officer_note, is_demo, created_at, processed_at, resolved_at, ' +
  'days_open, depth_m'

function unwrap({ data, error }) {
  if (error) throw error
  return data
}

export function photoUrl(path) {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  // Foto data simulasi disajikan sebagai berkas statis aplikasi (public/seed/...).
  if (path.startsWith('/')) return path
  return supabase.storage.from('photos').getPublicUrl(path).data.publicUrl
}

export async function fetchFeed() {
  return unwrap(await supabase.from('report_feed').select(FEED_COLUMNS).order('depth_m', { ascending: false }))
}

export async function fetchReport(code) {
  return unwrap(
    await supabase.from('report_feed').select(FEED_COLUMNS).eq('code', code.trim().toUpperCase()).maybeSingle(),
  )
}

// Posisi laporan di antrean petugas: laporan belum selesai diurutkan dari yang paling dalam.
export async function fetchQueuePosition(report) {
  const active = () => supabase.from('report_feed').select('id', { count: 'exact', head: true }).neq('status', 'selesai')
  const [deeper, total] = await Promise.all([active().gt('depth_m', report.depth_m), active()])
  if (deeper.error) throw deeper.error
  if (total.error) throw total.error
  return { rank: (deeper.count ?? 0) + 1, total: total.count ?? 0 }
}

export async function fetchReportsByIds(ids) {
  if (!ids.length) return []
  return unwrap(await supabase.from('report_feed').select(FEED_COLUMNS).in('id', ids))
}

// Laporan yang dipantau dari perangkat ini (kode lacak bersifat publik, sama seperti di peta).
export async function fetchReportsByCodes(codes) {
  if (!codes.length) return []
  return unwrap(await supabase.from('report_feed').select(FEED_COLUMNS).in('code', codes))
}

export async function fetchEvents(reportId) {
  return unwrap(
    await supabase
      .from('status_events')
      .select('id, status, note, photo_path, actor_name, created_at')
      .eq('report_id', reportId)
      .order('created_at', { ascending: true }),
  )
}

// Deteksi Sonar: laporan yang belum selesai dalam radius tertentu dari titik.
export async function sonarScan(lat, lng, radius = 100) {
  return unwrap(await supabase.rpc('sonar_scan', { p_lat: lat, p_lng: lng, p_radius: radius }))
}

export async function uploadPhoto(blob, kind, client = supabase) {
  const session = client === supabase ? await ensureSession() : (await client.auth.getSession()).data.session
  if (!session) throw new Error('Sesi berakhir. Silakan masuk lagi.')
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${session.user.id}/${kind}-${crypto.randomUUID()}.${ext}`
  unwrap(
    await client.storage
      .from('photos')
      .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false }),
  )
  return path
}

export async function createReport({ category, description, lat, lng, photoPath, thumbPath }) {
  await ensureSession()
  const data = unwrap(
    await supabase.rpc('create_report', {
      p_category: category,
      p_description: description,
      p_lat: lat,
      p_lng: lng,
      p_photo_path: photoPath,
      p_thumb_path: thumbPath,
    }),
  )
  return Array.isArray(data) ? data[0] : data
}

export async function supportReport(reportId) {
  await ensureSession()
  return unwrap(await supabase.rpc('support_report', { p_report_id: reportId }))
}

export async function reopenReport(reportId, note) {
  await ensureSession()
  unwrap(await supabase.rpc('reopen_report', { p_report_id: reportId, p_note: note || null }))
}

// Map: report_id → 'pelapor' | 'pendukung' untuk sesi di perangkat ini.
export async function myRelations() {
  const session = await getSession()
  const map = new Map()
  if (!session) return map
  const rows = unwrap(await supabase.rpc('my_reports'))
  for (const r of rows ?? []) {
    if (!map.has(r.report_id) || r.relation === 'pelapor') map.set(r.report_id, r.relation)
  }
  return map
}

export async function updateStatus(reportId, status, note, proofPath, client = supabase) {
  unwrap(
    await client.rpc('update_status', {
      p_report_id: reportId,
      p_status: status,
      p_note: note || null,
      p_proof_path: proofPath || null,
    }),
  )
}

export async function checkOfficer(client = supabase) {
  const { data, error } = await client.rpc('is_officer')
  return !error && data === true
}
