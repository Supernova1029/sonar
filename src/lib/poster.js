// Poster untuk ditempel di lokasi kerusakan. Warga yang lewat memindai QR lalu menekan Dukung
// pada laporan yang sudah ada, jadi tidak muncul laporan dobel. Digambar di kanvas: A4, 150 dpi.
// File ini (dan pustaka QR) baru dimuat saat warga menekan tombol poster.
const W = 1240
const H = 1754
const M = 104
const INK = '#0b1820'
const GRAY = '#46596a'
const ORANGE = '#ff5a1f'
const NAVY = '#051423'

async function fontsReady() {
  if (!document.fonts?.load) return
  await Promise.all(
    [
      '700 120px "Barlow Condensed"',
      '600 48px "Barlow Condensed"',
      '600 44px "Barlow"',
      '400 34px "Barlow"',
      '600 30px "JetBrains Mono"',
    ].map((f) => document.fonts.load(f)),
  ).catch(() => {})
}

function wrap(ctx, text, maxWidth) {
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

// Logo Sonar (sama dengan components/Logo.jsx): pelampung oranye dan tiga gelombang.
function drawLogo(ctx, x, y, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 32, size / 32)
  ctx.fillStyle = ORANGE
  ctx.beginPath()
  ctx.arc(16, 8, 4.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.strokeStyle = INK
  for (const [r, alpha] of [
    [8, 1],
    [13, 0.55],
    [17, 0.25],
  ]) {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(16, 8, r, Math.PI / 6, (5 * Math.PI) / 6)
    ctx.stroke()
  }
  ctx.restore()
}

/** Gambar poster dan kembalikan sebagai Blob PNG. */
export async function makePoster({ code, label, url }) {
  const [{ default: QR }] = await Promise.all([import('qrcode'), fontsReady()])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'

  // Kepala: logo dan nama aplikasi.
  drawLogo(ctx, M, M - 6, 76)
  ctx.fillStyle = INK
  ctx.font = '700 64px "Barlow Condensed", sans-serif'
  ctx.fillText('Sonar', M + 96, M + 50)
  ctx.fillStyle = GRAY
  ctx.font = '400 30px "Barlow", sans-serif'
  ctx.fillText('Laporan warga yang tidak tenggelam', M + 96, M + 92)
  ctx.fillStyle = INK
  ctx.fillRect(M, M + 132, W - 2 * M, 5)

  // Judul.
  let y = M + 262
  ctx.font = '700 120px "Barlow Condensed", sans-serif'
  for (const line of wrap(ctx, 'Kerusakan ini sudah dilaporkan', W - 2 * M)) {
    ctx.fillText(line, M, y)
    y += 112
  }

  // Kategori dan kode lacak.
  y += 18
  ctx.font = '600 44px "Barlow", sans-serif'
  for (const line of wrap(ctx, label, W - 2 * M).slice(0, 2)) {
    ctx.fillText(line, M, y)
    y += 56
  }
  ctx.font = '600 30px "JetBrains Mono", monospace'
  const chipW = ctx.measureText(code).width + 36
  ctx.fillStyle = '#e8eef3'
  ctx.fillRect(M, y - 4, chipW, 52)
  ctx.fillStyle = INK
  ctx.fillText(code, M + 18, y + 33)
  y += 96

  // Kode QR: modul utuh (bilangan bulat piksel) supaya tajam saat dicetak.
  const qr = QR.create(url, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  const footerTop = H - 128
  const textBlock = 250
  const room = Math.min(W - 2 * M, footerTop - y - textBlock)
  const cell = Math.max(4, Math.floor(room / (n + 8)))
  const side = cell * n
  const qx = Math.round((W - side) / 2)
  const qy = y + cell * 4
  ctx.fillStyle = INK
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) ctx.fillRect(qx + c * cell, qy + r * cell, cell, cell)
    }
  }
  y = qy + side + cell * 4 + 70

  // Ajakan.
  ctx.textAlign = 'center'
  ctx.font = '700 64px "Barlow Condensed", sans-serif'
  ctx.fillText('Pindai, lalu tekan Dukung', W / 2, y)
  y += 58
  ctx.fillStyle = GRAY
  ctx.font = '400 34px "Barlow", sans-serif'
  const body =
    'Terdampak juga? Tidak perlu lapor ulang. Setiap dukungan membuat laporan ini makin dalam di antrean petugas, jadi makin cepat ditangani.'
  for (const line of wrap(ctx, body, W - 2 * M - 80)) {
    ctx.fillText(line, W / 2, y)
    y += 46
  }

  // Kaki: alamat laporan untuk yang tidak bisa memindai.
  ctx.fillStyle = NAVY
  ctx.fillRect(0, footerTop, W, H - footerTop)
  ctx.fillStyle = ORANGE
  ctx.fillRect(0, footerTop, W, 10)
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 30px "JetBrains Mono", monospace'
  const shown = url.replace(/^https?:\/\//, '').replace(/\?.*$/, '')
  ctx.fillText(shown, W / 2, footerTop + 76, W - 2 * M)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Poster gagal dibuat.'))), 'image/png'),
  )
}

/** Unduh Blob sebagai berkas. */
export function saveBlob(blob, filename) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

/**
 * Cetak gambar saja: halaman disembunyikan lewat CSS cetak (lihat #cetak-poster di index.css),
 * jadi juga berjalan di Chrome Android yang selalu mencetak seluruh tab.
 */
export async function printBlob(blob) {
  document.getElementById('cetak-poster')?.remove()
  const holder = document.createElement('div')
  holder.id = 'cetak-poster'
  const img = document.createElement('img')
  img.alt = ''
  const src = URL.createObjectURL(blob)
  img.src = src
  holder.appendChild(img)
  document.body.appendChild(holder)
  const root = document.documentElement
  root.classList.add('cetak-poster')
  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup)
    root.classList.remove('cetak-poster')
    holder.remove()
    URL.revokeObjectURL(src)
  }
  window.addEventListener('afterprint', cleanup)
  try {
    await img.decode()
  } catch {
    /* tetap dicetak */
  }
  window.print()
}
