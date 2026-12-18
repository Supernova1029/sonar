// Web Worker untuk "Tebak dari foto". Model gambar MobileCLIP-S0 dijalankan ONNX Runtime Web di sini,
// di luar thread utama, jadi animasi halaman tetap mulus. Foto warga tidak pernah dikirim ke server mana pun.
import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

ort.env.wasm.wasmPaths = { wasm: wasmUrl }
// Banyak thread butuh cross-origin isolation (header COOP/COEP). Tanpa itu, satu thread sudah cukup cepat.
ort.env.wasm.numThreads = 1

// Dikunci ke satu commit: vektor teks di ai-teks.json dihitung dari versi model yang sama.
// fp16 berukuran setengah fp32 dengan hasil yang sama persis (sudah diuji). Versi int8 tidak dipakai:
// model gambar ini rusak bila dikuantisasi.
const MODEL = {
  url: 'https://huggingface.co/Xenova/mobileclip_s0/resolve/757d59c9c6870a76a4b0306f05f5061bca15c39f/onnx/vision_model_fp16.onnx',
  bytes: 22876479,
}
const CACHE = 'sonar-ai-v1'
const SIZE = 256

// Modul wasm terkecil yang memakai instruksi SIMD: dicek dulu agar perangkat lama tidak mengunduh model percuma.
const SIMD_PROBE = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])

const post = (msg, transfer = []) => self.postMessage(msg, transfer)

let session = null

function load() {
  session ??= (async () => {
    if (!WebAssembly.validate(SIMD_PROBE)) throw new Error('Browser ini belum mendukung WebAssembly SIMD.')
    // Mesin ONNX (wasm) diunduh bersamaan dengan model, bukan sesudahnya.
    const engine = fetch(wasmUrl).then((r) => {
      if (!r.ok) throw new Error(`Mesin AI tidak bisa diunduh (HTTP ${r.status}).`)
      return r.arrayBuffer()
    })
    engine.catch(() => {}) // ditangani saat ditunggu di bawah
    const bytes = await download(MODEL)
    post({ type: 'stage', stage: 'compile' })
    ort.env.wasm.wasmBinary = await engine
    return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] })
  })()
  // Percobaan berikutnya boleh mengulang dari awal.
  session.catch(() => {
    session = null
  })
  return session
}

// Diunduh sekali, lalu disimpan di Cache Storage browser.
async function download({ url, bytes: expected }) {
  let cache = null
  try {
    cache = await caches.open(CACHE)
    const hit = await cache.match(url)
    if (hit) return new Uint8Array(await hit.arrayBuffer())
  } catch {
    /* Cache Storage tidak tersedia (mis. mode privat): unduh biasa */
  }

  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`Model AI tidak bisa diunduh (HTTP ${res.status}).`)
  const total = Number(res.headers.get('content-length')) || expected
  const reader = res.body.getReader()
  const chunks = []
  let loaded = 0
  let last = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    const now = performance.now()
    if (now - last > 120) {
      last = now
      post({ type: 'progress', loaded, total })
    }
  }
  post({ type: 'progress', loaded, total: loaded })

  const bytes = new Uint8Array(loaded)
  let offset = 0
  for (const c of chunks) {
    bytes.set(c, offset)
    offset += c.length
  }
  cache?.put(url, new Response(bytes.slice())).catch(() => {})
  return bytes
}

self.onmessage = async ({ data: { id, pixels } }) => {
  try {
    const s = await load()
    if (!pixels) return post({ id, type: 'ready' })
    post({ type: 'stage', stage: 'run' })
    const feeds = { [s.inputNames[0]]: new ort.Tensor('float32', pixels, [1, 3, SIZE, SIZE]) }
    const out = await s.run(feeds)
    const embedding = Float32Array.from((out.image_embeds ?? out[s.outputNames[0]]).data)
    post({ id, type: 'result', embedding }, [embedding.buffer])
  } catch (e) {
    post({ id, type: 'error', message: String(e?.message ?? e) })
  }
}
