// Kartu cerita 1080 × 1920 untuk Status WhatsApp / Instagram Story: foto, kedalaman, dan QR laporan.
// Digambar di kanvas di browser; dimuat hanya saat warga menekan tombolnya.
import { drawLogo, fontsReady, wrap } from './poster.js'
import { photoUrl } from './api.js'
import { formatDepth, zoneOf } from './depth.js'

const W = 1080
const H = 1920
const M = 84
const INK = '#e6eff5'
const INK2 = '#93a8b9'
const ORANGE = '#ff5a1f'
const nf = new Intl.NumberFormat('id-ID')
const nf1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous' // tanpa izin CORS gambar gagal dimuat (bukan mengotori kanvas), lalu dipakai cadangan
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Foto gagal dimuat'))
    img.src = src
  })
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

// Gambar foto seperti object-fit: cover.
function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / s
  const sh = h / s
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
}

export async function makeStory(r, url) {
  const done = r.status === 'selesai'
  // Laporan selesai yang punya foto bukti memamerkan foto sesudah perbaikan.
  const proof = done && r.proof_path
  const src = photoUrl(proof ? r.proof_path : r.photo_path)
  const [{ default: QR }, photo] = await Promise.all([
    import('qrcode'),
    src ? loadImage(src).catch(() => null) : null,
    fontsReady(),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0c253b')
  bg.addColorStop(1, '#020911')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // Kepala.
  drawLogo(ctx, M, 92, 64, INK)
  ctx.fillStyle = INK
  ctx.font = '700 58px "Barlow Condensed", sans-serif'
  ctx.fillText('Sonar', M + 80, 146)
  ctx.fillStyle = INK2
  ctx.font = '400 30px "Barlow", sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText('Laporan warga yang tidak tenggelam', W - M, 142)
  ctx.textAlign = 'left'

  // Foto (4:3) atau, bila tidak ada, bidang berwarna zona.
  const zone = zoneOf(r.depth_m)
  const px = M
  const py = 210
  const pw = W - 2 * M
  // Tidak setinggi 4:3: bagian bawah layar Story tertutup kolom balasan, jadi QR harus naik.
  const ph = 600
  ctx.save()
  roundRect(ctx, px, py, pw, ph, 28)
  ctx.clip()
  if (photo) drawCover(ctx, photo, px, py, pw, ph)
  else {
    ctx.fillStyle = zone.color
    ctx.fillRect(px, py, pw, ph)
    ctx.fillStyle = zone.ink
    ctx.font = '600 40px "Barlow", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('Foto belum tersedia', W / 2, py + ph / 2 + 14)
    ctx.textAlign = 'left'
  }
  ctx.restore()

  // Kategori dan kode.
  let y = py + ph + 90
  ctx.fillStyle = INK
  ctx.font = '700 80px "Barlow Condensed", sans-serif'
  for (const line of wrap(ctx, r.category_label, pw).slice(0, 2)) {
    ctx.fillText(line, M, y)
    y += 82
  }
  ctx.font = '600 32px "JetBrains Mono", monospace'
  const chipW = ctx.measureText(r.code).width + 36
  ctx.fillStyle = 'rgba(230, 239, 245, 0.12)'
  roundRect(ctx, M, y - 14, chipW, 54, 8)
  ctx.fill()
  ctx.fillStyle = INK
  ctx.fillText(r.code, M + 18, y + 24)
  y += 116

  // Angka utama: kedalaman (belum selesai) atau lama penanganan (selesai).
  const days = Math.max(0, Number(r.days_open) || 0)
  ctx.fillStyle = INK2
  ctx.font = '600 32px "Barlow", sans-serif'
  ctx.fillText(done ? 'Sudah ditangani' : 'Kedalaman laporan', M, y)
  y += 118
  ctx.fillStyle = INK
  ctx.font = '700 140px "Barlow Condensed", sans-serif'
  const big = done ? `${nf1.format(days)} hari` : formatDepth(r.depth_m)
  ctx.fillText(big, M, y)
  if (!done) {
    // Label zona di samping angka, berwarna zona dengan tinta yang terbaca di atasnya.
    const bigW = ctx.measureText(big).width
    ctx.font = '600 32px "Barlow", sans-serif'
    const zw = ctx.measureText(zone.name).width + 40
    const zx = Math.min(M + bigW + 28, W - M - zw)
    ctx.fillStyle = zone.color
    roundRect(ctx, zx, y - 62, zw, 56, 28)
    ctx.fill()
    ctx.strokeStyle = 'rgba(230, 239, 245, 0.35)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = zone.ink
    ctx.fillText(zone.name, zx + 20, y - 23)
  }
  y += 58
  ctx.fillStyle = INK2
  ctx.font = '400 34px "Barlow", sans-serif'
  const people = 1 + (Number(r.support_count) || 0)
  ctx.fillText(
    done ? `sejak dilaporkan · ${nf.format(people)} warga terdampak` : `${nf.format(Math.floor(days))} hari belum ditangani · ${nf.format(people)} warga terdampak`,
    M,
    y,
  )

  // Kartu QR dan ajakan, tepat di bawah angka. Di Instagram/WhatsApp, ±250 px terbawah tertutup kolom balasan,
  // jadi QR harus selesai di atas y ≈ 1650 agar tetap bisa dipindai.
  const qrBox = 264
  const qy = y + 64
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, M, qy, qrBox, qrBox, 20)
  ctx.fill()
  const qr = QR.create(url, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  const cell = Math.floor((qrBox - 40) / n)
  const qx = M + Math.round((qrBox - cell * n) / 2)
  const qq = qy + Math.round((qrBox - cell * n) / 2)
  ctx.fillStyle = '#050d13'
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (qr.modules.get(i, j)) ctx.fillRect(qx + j * cell, qq + i * cell, cell, cell)

  const tx = M + qrBox + 44
  const tw = W - M - tx
  let ty = qy + 70
  ctx.fillStyle = INK
  ctx.font = '700 56px "Barlow Condensed", sans-serif'
  const cta = !done ? 'Pindai, lalu tekan Dukung' : proof ? 'Pindai untuk lihat foto sebelum dan sesudah' : 'Pindai untuk lihat riwayatnya'
  for (const line of wrap(ctx, cta, tw)) {
    ctx.fillText(line, tx, ty)
    ty += 60
  }
  ctx.fillStyle = INK2
  ctx.font = '400 30px "Barlow", sans-serif'
  const body = done ? 'Laporan warga ini sudah ditandai selesai oleh petugas.' : 'Terdampak juga? Tidak perlu lapor ulang. Dukunganmu membuatnya makin cepat ditangani.'
  for (const line of wrap(ctx, body, tw).slice(0, 4)) {
    ctx.fillText(line, tx, ty + 6)
    ty += 40
  }
  ctx.fillStyle = ORANGE
  ctx.fillRect(0, H - 64, W, 8)
  ctx.fillStyle = INK2
  ctx.font = '600 26px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText(url.replace(/^https?:\/\//, '').replace(/\?.*$/, ''), W / 2, H - 20, W - 2 * M)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Kartu gagal dibuat.'))), 'image/png'),
  )
}
