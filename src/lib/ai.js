// "Tebak dari foto": AI di perangkat warga menebak kategori kerusakan dari foto.
// Cara kerja (zero-shot, tanpa melatih model sendiri):
// 1. Model gambar MobileCLIP-S0 mengubah foto menjadi vektor 512 angka (di ai-worker.js).
// 2. Vektor itu dibandingkan dengan vektor deskripsi tiap kategori (ai-teks.json, dihitung sekali
//    lewat scripts/ai-teks.mjs). Makin mirip arahnya, makin besar peluang kategorinya.
import teks from './ai-teks.json'
import { decodeImage } from './image.js'

const SIZE = 256 // ukuran masukan MobileCLIP-S0
const CONFIDENT = 0.6 // di atas ini kategori dipilih otomatis

const PROMPTS = teks.prompts.map(({ k, s, v }) => {
  const bin = atob(v)
  const vec = new Float32Array(bin.length)
  for (let i = 0; i < bin.length; i++) vec[i] = ((bin.charCodeAt(i) << 24) >> 24) * s // byte → int8 → float
  return { k, vec }
})

let worker = null
let seq = 0
const pending = new Map()
let listener = null

function getWorker() {
  if (worker) return worker
  worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress' || data.type === 'stage') return listener?.(data)
    const job = pending.get(data.id)
    if (!job) return
    pending.delete(data.id)
    if (data.type === 'error') job.reject(new Error(data.message))
    else job.resolve(data)
  }
  worker.onerror = (e) => {
    for (const job of pending.values()) job.reject(new Error(e.message || 'AI tidak bisa dimuat.'))
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

function call(msg, transfer = []) {
  const id = ++seq
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    getWorker().postMessage({ id, ...msg }, transfer)
  })
}

// Mulai memuat model lebih awal (misalnya saat warga sedang memilih foto).
export function warmUp(onStatus) {
  listener = onStatus
  return call({})
}

export async function guessCategory(file, onStatus) {
  listener = onStatus
  const pixels = await toPixels(file)
  const { embedding } = await call({ pixels }, [pixels.buffer])
  return rank(embedding)
}

// Sisi terpendek jadi 256 px lalu potong tengah 256×256, nilai 0–1 per kanal (tanpa normalisasi),
// persis seperti preprocessor_config.json model.
async function toPixels(file) {
  const img = await decodeImage(file)
  try {
    const scale = SIZE / Math.min(img.width, img.height)
    const w = img.width * scale
    const h = img.height * scale
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img.source, (SIZE - w) / 2, (SIZE - h) / 2, w, h)
    const { data } = ctx.getImageData(0, 0, SIZE, SIZE)
    const plane = SIZE * SIZE
    const pixels = new Float32Array(3 * plane)
    for (let i = 0; i < plane; i++) {
      pixels[i] = data[i * 4] / 255
      pixels[plane + i] = data[i * 4 + 1] / 255
      pixels[2 * plane + i] = data[i * 4 + 2] / 255
    }
    return pixels
  } finally {
    img.cleanup()
  }
}

// Peluang tiap kategori = jumlah peluang semua deskripsinya (softmax kemiripan kosinus × 100).
function rank(embedding) {
  let norm = 0
  for (const x of embedding) norm += x * x
  norm = Math.sqrt(norm)
  const logits = PROMPTS.map(({ vec }) => {
    let dot = 0
    for (let i = 0; i < vec.length; i++) dot += vec[i] * embedding[i]
    return (teks.logitScale * dot) / norm
  })
  const max = Math.max(...logits)
  const exps = logits.map((l) => Math.exp(l - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  const byId = {}
  PROMPTS.forEach(({ k }, i) => (byId[k] = (byId[k] ?? 0) + exps[i] / sum))

  const ranked = Object.entries(byId)
    .filter(([id]) => id !== 'bukan')
    .map(([id, p]) => ({ id, p }))
    .sort((a, b) => b.p - a.p)
  return { ranked, notDamage: byId.bukan ?? 0, confident: ranked[0].p >= CONFIDENT }
}
