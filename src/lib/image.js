// Foto dikompres di browser sebelum diunggah:
// - lebih cepat & hemat kuota warga,
// - halaman peta tetap ringan karena daftar memakai thumbnail,
// - metadata EXIF (termasuk koordinat GPS rumah pelapor) ikut terbuang
//   karena gambar digambar ulang lewat canvas.

export async function compressPhoto(file) {
  const img = await decodeImage(file)
  try {
    const full = await render(img, 1280, 0.8)
    const thumb = await render(img, 400, 0.72)
    return { full, thumb }
  } finally {
    img.cleanup()
  }
}

async function render(img, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d').drawImage(img.source, 0, 0, w, h)
  let blob = await toBlob(canvas, 'image/webp', quality)
  // Browser lama yang tidak bisa membuat WebP akan mengembalikan PNG: pakai JPEG saja.
  if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality)
  if (!blob) throw new Error('Foto tidak bisa diproses. Coba foto lain.')
  return blob
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

export async function decodeImage(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('File yang dipilih bukan gambar.')
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height, cleanup: () => bmp.close() }
    } catch {
      /* lanjut ke cara lama di bawah */
    }
  }
  const url = URL.createObjectURL(file)
  const el = new Image()
  el.src = url
  try {
    await el.decode()
  } catch {
    URL.revokeObjectURL(url)
    throw new Error('Format foto ini tidak didukung browser. Coba JPG atau PNG.')
  }
  return { source: el, width: el.naturalWidth, height: el.naturalHeight, cleanup: () => URL.revokeObjectURL(url) }
}
