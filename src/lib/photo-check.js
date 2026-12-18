// Cek cepat kualitas foto di perangkat warga, sebelum dikirim: terlalu gelap, terlalu terang, atau buram.
// Foto diperkecil ke 320 px lalu diukur rata-rata kecerahannya dan variansi Laplacian (ketajaman tepi).
// Hanya saran: laporan tetap bisa dikirim.
import { decodeImage } from './image.js'

const SIDE = 320
export const LIMITS = { dark: 40, bright: 230, blur: 60 }

export function measure(source, width, height) {
  const scale = Math.min(1, SIDE / Math.max(width, height))
  const w = Math.max(3, Math.round(width * scale))
  const h = Math.max(3, Math.round(height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(source, 0, 0, w, h)
  const px = ctx.getImageData(0, 0, w, h).data
  const gray = new Float32Array(w * h)
  let sum = 0
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    gray[i] = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]
    sum += gray[i]
  }
  let s = 0
  let s2 = 0
  let n = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const lap = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i]
      s += lap
      s2 += lap * lap
      n++
    }
  }
  return { brightness: sum / gray.length, sharpness: n ? s2 / n - (s / n) ** 2 : 0 }
}

export function verdict({ brightness, sharpness }) {
  if (brightness < LIMITS.dark) return 'gelap'
  if (brightness > LIMITS.bright) return 'terang'
  if (sharpness < LIMITS.blur) return 'buram'
  return null
}

/** 'gelap' | 'terang' | 'buram' | null */
export async function checkPhoto(file) {
  const img = await decodeImage(file)
  try {
    return verdict(measure(img.source, img.width, img.height))
  } finally {
    img.cleanup()
  }
}
