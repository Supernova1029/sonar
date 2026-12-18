import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Alamat lengkap situs untuk pratinjau tautan (Open Graph butuh URL absolut untuk gambarnya).
// Di Vercel diambil otomatis dari domain produksi proyek.
const SITE_URL = (
  process.env.VITE_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
  'http://localhost:5173'
).replace(/\/$/, '')

const siteUrl = () => ({
  name: 'sonar-site-url',
  transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', SITE_URL),
})

export default defineConfig({
  plugins: [react(), tailwindcss(), siteUrl()],
  // ONNX Runtime Web (AI "Tebak dari foto") memuat berkas .wasm-nya sendiri: jangan di-prebundle saat dev.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  worker: { format: 'es' },
})
