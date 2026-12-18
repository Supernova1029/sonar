// Menghitung vektor teks kategori untuk fitur "Tebak dari foto". Cukup sekali, di komputer pengembang:
// browser warga hanya memuat model gambar, sedangkan teksnya sudah menjadi angka di src/lib/ai-teks.json.
//
//   npm i --no-save @huggingface/transformers
//   node scripts/ai-teks.mjs
import { writeFileSync } from 'node:fs'
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers'

const MODEL = 'Xenova/mobileclip_s0'

// Deskripsi berbahasa Inggris, bahasa yang dipakai saat model dilatih. Satu kategori boleh punya
// beberapa wujud (halte, bangku, trotoar...): peluang kategori = jumlah peluang semua deskripsinya.
const PROMPTS = {
  jalan: [
    'a photo of a pothole in an asphalt road',
    'a damaged road full of potholes',
    'a cracked and broken asphalt street',
    'a pothole filled with rainwater on a street',
    'a road surface with crumbling asphalt and gravel',
  ],
  kabel: [
    'a photo of tangled electrical cables hanging from a utility pole',
    'a messy bundle of overhead wires on a street pole',
    'a leaning electricity pole about to fall',
    'low hanging cables drooping over a street',
    'a broken concrete utility pole',
  ],
  pohon: [
    'a photo of a fallen tree blocking the road',
    'a large tree that has fallen onto a street',
    'a broken tree branch lying on the road',
    'a leaning tree about to fall over a road',
    'an uprooted tree after a storm',
    'a fallen tree trunk lying on the sidewalk',
    'a tree that fell onto a parked car',
  ],
  drainase: [
    'a photo of a clogged drainage ditch full of trash',
    'a blocked roadside gutter with dirty stagnant water',
    'a flooded street after heavy rain',
    'an overflowing open sewer channel',
    'a concrete drainage canal blocked by garbage and mud',
  ],
  penerangan: [
    'a photo of a broken street light',
    'a street lamp on a tall pole',
    'a dark street at night where the street light is off',
    'a damaged street lamp with a broken cover',
  ],
  sampah: [
    'a photo of a pile of garbage on the side of the road',
    'plastic trash bags piled up on the street',
    'an illegal dump site full of plastic waste',
    'an overflowing garbage bin',
    'rubbish and litter scattered on the ground',
  ],
  fasum: [
    'a photo of a damaged bus stop shelter',
    'a broken park bench',
    'a broken sidewalk with cracked paving tiles',
    'a damaged road sign',
    'a broken railing on a bridge',
    'a damaged playground in a public park',
  ],
  // Bukan foto kerusakan: Sonar tidak menebak kategori.
  bukan: [
    'a selfie of a person',
    'a photo of food on a plate',
    'a screenshot of a phone screen with text',
    'a photo of a cat or a dog',
    'the interior of a room in a house',
    'a beautiful natural landscape',
    'a clean street in good condition',
    'an abstract colorful digital artwork',
    'a flat graphic illustration with text',
  ],
}

const tokenizer = await AutoTokenizer.from_pretrained(MODEL)
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'fp32' })

// Tiap vektor (512 angka, panjang 1) disimpan sebagai int8 + satu faktor skala, lalu base64.
const prompts = []
for (const [k, texts] of Object.entries(PROMPTS)) {
  const inputs = tokenizer(texts, { padding: 'max_length', truncation: true })
  const { text_embeds } = await model(inputs)
  for (const v of text_embeds.normalize(2, -1).tolist()) {
    const max = Math.max(...v.map(Math.abs))
    const q = Int8Array.from(v, (x) => Math.round((x / max) * 127))
    prompts.push({ k, s: Number((max / 127).toPrecision(6)), v: Buffer.from(q.buffer).toString('base64') })
  }
}

const out = new URL('../src/lib/ai-teks.json', import.meta.url)
writeFileSync(out, JSON.stringify({ model: MODEL, logitScale: 100, prompts }) + '\n')
console.log(`${prompts.length} deskripsi ditulis ke ${out.pathname}`)
