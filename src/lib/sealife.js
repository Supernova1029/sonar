// Penghuni laut di latar belakang situs. Tiap zona kedalaman punya penghuninya sendiri:
// teri, penyu, pari manta, dan tongkol di zona cahaya; ubur-ubur, cumi, dan paus sperma di zona senja;
// ikan lentera di zona tengah malam; ikan pemancing dan ikan siput di zona abisal.
// Semuanya digambar dengan path kanvas, jadi tidak ada gambar yang perlu diunduh.

const TAU = Math.PI * 2
const PING_SPEED = 640 // px per detik
const CONTACT_S = 2.8 // lama tanda kontak sonar terlihat (detik)
const TORCH_R = 190
const FLEE_R = 120
export const PAGE_DEPTH = 0.62

const INK = '#020a16'
const SILVER = '#d6eefb'
const RIM = '#7fa8cc'
const GLOW = '#86e3ff'
const PALE = '#c4e6fb'

// Pecahan kedalaman (0 = permukaan, 1 = dasar) ke meter, mengikuti zona laporan di aplikasi.
const METERS = [
  [0, 0],
  [0.22, 200],
  [0.5, 1000],
  [0.78, 4000],
  [1, 11000],
]
export function metersAt(f) {
  for (let i = 1; i < METERS.length; i++) {
    const [f1, m1] = METERS[i]
    if (f <= f1) {
      const [f0, m0] = METERS[i - 1]
      return m0 + ((m1 - m0) * (f - f0)) / (f1 - f0)
    }
  }
  return METERS[METERS.length - 1][1]
}

const nf = new Intl.NumberFormat('id-ID')
function depthText(m) {
  const step = m < 100 ? 5 : m < 1000 ? 10 : 50
  return nf.format(Math.max(step, Math.round(m / step) * step))
}

const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Lapisan jauh bergeser lebih lambat saat digulir dan tampak lebih kecil serta samar.
const LAYERS = {
  deep: { par: 0.22, scale: 1, alpha: 1, speed: 0.5 },
  far: { par: 0.3, scale: 0.6, alpha: 0.55, speed: 0.6 },
  near: { par: 0.6, scale: 1, alpha: 1, speed: 1 },
}

// [jenis, posisi kedalaman di halaman (0–1), lapisan, posisi awal di layar (opsional)]
const HOME_CAST = [
  ['teri', 0, 'near', [0.88, 0.33]],
  ['penyu', 0, 'near', [0.3, 0.15]],
  ['teri', 0.02, 'far', [0.55, 0.1]],
  ['teri', 0.06, 'far'],
  ['pari', 0.1, 'near'],
  ['tongkol', 0.15, 'near'],
  ['teri', 0.2, 'far'],
  ['ubur', 0.27, 'near'],
  ['tongkol', 0.3, 'far'],
  ['ubur', 0.35, 'far'],
  ['paus', 0.42, 'deep'],
  ['cumi', 0.45, 'near'],
  ['ubur', 0.5, 'near'],
  ['lentera', 0.55, 'near'],
  ['lentera', 0.6, 'far'],
  ['cumi', 0.64, 'far'],
  ['ubur', 0.69, 'near'],
  ['lentera', 0.73, 'near'],
  ['pemancing', 0.79, 'near'],
  ['ubur', 0.85, 'far'],
  ['siput', 0.9, 'near'],
  ['pemancing', 0.95, 'far'],
]
// Halaman lain berada di zona tengah malam.
const PAGE_CAST = [
  ['lentera', 0.05, 'near'],
  ['ubur', 0.2, 'far'],
  ['cumi', 0.38, 'near'],
  ['ubur', 0.55, 'near'],
  ['lentera', 0.7, 'far'],
  ['pemancing', 0.85, 'far'],
  ['ubur', 0.97, 'near'],
]

// ---------- bentuk ----------

// Badan ikan menghadap ke kanan (+x), berpusat di (0, 0).
function fishPath(ctx, L, H, wag) {
  const t = wag * H * 0.55
  ctx.beginPath()
  ctx.moveTo(L * 0.5, H * 0.04)
  ctx.bezierCurveTo(L * 0.4, -H * 0.62, -L * 0.1, -H * 0.6, -L * 0.34, -H * 0.1 + t * 0.35)
  ctx.lineTo(-L * 0.5, -H * 0.58 + t)
  ctx.lineTo(-L * 0.42, t * 0.8)
  ctx.lineTo(-L * 0.5, H * 0.58 + t)
  ctx.lineTo(-L * 0.34, H * 0.1 + t * 0.35)
  ctx.bezierCurveTo(-L * 0.1, H * 0.6, L * 0.4, H * 0.62, L * 0.5, H * 0.04)
  ctx.closePath()
}

function drawTeri(ctx, fi, g, env, a, rv) {
  const L = fi.L
  const H = L * 0.26
  ctx.fillStyle = INK
  ctx.globalAlpha = a * (0.5 + rv * 0.3)
  fishPath(ctx, L, H, Math.sin(fi.wp) * 0.6)
  ctx.fill()
  // Garis perak di sisi badan berkilau bergelombang melintasi kawanan.
  const shine = 0.5 + 0.5 * Math.sin(env.t * 2.2 - (g.x + fi.x) * 0.035)
  ctx.globalAlpha = a * (0.1 + shine * 0.4) * g.light
  ctx.strokeStyle = SILVER
  ctx.lineWidth = Math.max(0.7, H * 0.24)
  ctx.beginPath()
  ctx.moveTo(L * 0.32, -H * 0.02)
  ctx.lineTo(-L * 0.3, H * 0.02)
  ctx.stroke()
}

function drawTongkol(ctx, fi, g, env, a, rv) {
  const L = fi.L
  const H = L * 0.27
  ctx.fillStyle = INK
  ctx.globalAlpha = a * (0.55 + rv * 0.3)
  fishPath(ctx, L, H, Math.sin(fi.wp) * 0.45)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(L * 0.12, -H * 0.42)
  ctx.lineTo(-L * 0.02, -H * 0.95)
  ctx.lineTo(-L * 0.08, -H * 0.4)
  ctx.moveTo(-L * 0.1, H * 0.4)
  ctx.lineTo(-L * 0.18, H * 0.8)
  ctx.lineTo(-L * 0.22, H * 0.36)
  ctx.fill()
  ctx.strokeStyle = SILVER
  ctx.lineWidth = 1
  ctx.globalAlpha = a * 0.24 * g.light
  ctx.beginPath()
  ctx.moveTo(L * 0.38, H * 0.2)
  ctx.quadraticCurveTo(0, H * 0.46, -L * 0.3, H * 0.14)
  ctx.stroke()
}

function drawLentera(ctx, fi, g, env, a, rv) {
  const L = fi.L
  const H = L * 0.3
  ctx.fillStyle = INK
  ctx.globalAlpha = a * (0.55 + rv * 0.35)
  fishPath(ctx, L, H, Math.sin(fi.wp) * 0.5)
  ctx.fill()
  if (rv > 0.05) {
    ctx.strokeStyle = RIM
    ctx.lineWidth = 0.8
    ctx.globalAlpha = a * rv * 0.6
    ctx.stroke()
  }
  ctx.fillStyle = '#9fc4de'
  ctx.globalAlpha = a * (0.22 + rv * 0.4)
  ctx.beginPath()
  ctx.arc(L * 0.33, -H * 0.06, H * 0.2, 0, TAU)
  ctx.fill()
  // Fotofor: titik cahaya di sepanjang perut, berkedip pelan.
  const glow = Math.min(1, 0.55 + 0.45 * Math.sin(env.t * 2.4 + fi.p) + g.flare)
  ctx.fillStyle = GLOW
  for (let i = 0; i < 5; i++) {
    const x = L * (0.24 - i * 0.12)
    const y = H * 0.3
    ctx.globalAlpha = a * 0.22 * glow
    ctx.beginPath()
    ctx.arc(x, y, 2.6, 0, TAU)
    ctx.fill()
    ctx.globalAlpha = a * 0.95 * glow
    ctx.beginPath()
    ctx.arc(x, y, 0.9, 0, TAU)
    ctx.fill()
  }
}

// Sirip penyu: lebar di pangkal, meruncing dan melengkung ke belakang seperti sayap.
function wing(ctx, x, y, len, ang) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.beginPath()
  ctx.moveTo(len * 0.05, -len * 0.07)
  ctx.quadraticCurveTo(-len * 0.35, -len * 0.13, -len, len * 0.06)
  ctx.quadraticCurveTo(-len * 0.45, len * 0.05, -len * 0.02, len * 0.08)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawPenyu(ctx, g, env, a, rv) {
  const L = g.L
  const flap = Math.sin(g.ph)
  ctx.fillStyle = INK
  // Sirip depan sisi jauh, di balik tempurung.
  ctx.globalAlpha = a * 0.3
  wing(ctx, L * 0.2, -L * 0.02, L * 0.5, -0.35 + flap * 0.5)
  ctx.globalAlpha = a * (0.55 + rv * 0.3)
  // Kepala dan leher.
  ctx.beginPath()
  ctx.moveTo(L * 0.24, -L * 0.045)
  ctx.quadraticCurveTo(L * 0.36, -L * 0.095, L * 0.45, -L * 0.07)
  ctx.quadraticCurveTo(L * 0.52, -L * 0.045, L * 0.49, L * 0.0)
  ctx.quadraticCurveTo(L * 0.44, L * 0.035, L * 0.28, L * 0.05)
  ctx.closePath()
  ctx.fill()
  // Tempurung.
  ctx.beginPath()
  ctx.moveTo(L * 0.3, L * 0.03)
  ctx.bezierCurveTo(L * 0.24, -L * 0.2, -L * 0.22, -L * 0.22, -L * 0.36, L * 0.02)
  ctx.quadraticCurveTo(-L * 0.05, L * 0.12, L * 0.3, L * 0.03)
  ctx.fill()
  // Sirip belakang.
  ctx.beginPath()
  ctx.moveTo(-L * 0.24, L * 0.05)
  ctx.quadraticCurveTo(-L * 0.34, L * 0.11, -L * 0.43, L * 0.1 + flap * L * 0.02)
  ctx.quadraticCurveTo(-L * 0.36, L * 0.05, -L * 0.3, L * 0.02)
  ctx.closePath()
  ctx.fill()
  // Sirip depan sisi dekat: mengayuh ke bawah-belakang, lalu kembali.
  wing(ctx, L * 0.16, L * 0.04, L * 0.52, -0.25 - flap * 0.55)
  // Kilau tipis di punggung tempurung.
  ctx.strokeStyle = SILVER
  ctx.lineWidth = 1
  ctx.globalAlpha = a * (0.14 + rv * 0.2) * g.light
  ctx.beginPath()
  ctx.moveTo(L * 0.2, -L * 0.1)
  ctx.bezierCurveTo(L * 0.1, -L * 0.17, -L * 0.15, -L * 0.17, -L * 0.26, -L * 0.07)
  ctx.stroke()
}

// Pari manta tampak dari bawah: sayap lebar mengepak naik-turun.
function drawPari(ctx, g, env, a, rv) {
  const L = g.L
  const span = L * 0.5 * (0.82 + 0.18 * Math.cos(g.ph))
  const lag = Math.sin(g.ph) * L * 0.05
  const tip = -L * 0.17 - lag
  ctx.fillStyle = INK
  ctx.globalAlpha = a * (0.5 + rv * 0.3)
  ctx.beginPath()
  ctx.moveTo(L * 0.18, -L * 0.07)
  ctx.quadraticCurveTo(L * 0.07, -span * 0.55, tip, -span)
  ctx.quadraticCurveTo(-L * 0.06, -span * 0.42, -L * 0.21, -L * 0.07)
  ctx.lineTo(-L * 0.25, 0)
  ctx.lineTo(-L * 0.21, L * 0.07)
  ctx.quadraticCurveTo(-L * 0.06, span * 0.42, tip, span)
  ctx.quadraticCurveTo(L * 0.07, span * 0.55, L * 0.18, L * 0.07)
  // Sirip kepala (cephalic) yang menggulung di depan mulut.
  ctx.quadraticCurveTo(L * 0.285, L * 0.08, L * 0.27, L * 0.035)
  ctx.lineTo(L * 0.2, L * 0.03)
  ctx.lineTo(L * 0.2, -L * 0.03)
  ctx.lineTo(L * 0.27, -L * 0.035)
  ctx.quadraticCurveTo(L * 0.285, -L * 0.08, L * 0.18, -L * 0.07)
  ctx.closePath()
  ctx.fill()
  // Badan di tengah sayap.
  ctx.beginPath()
  ctx.ellipse(-L * 0.01, 0, L * 0.22, L * 0.1, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-L * 0.22, 0)
  ctx.quadraticCurveTo(-L * 0.36, Math.sin(g.ph * 0.7) * L * 0.03, -L * 0.52, 0)
  ctx.stroke()
}

function drawUbur(ctx, g, env, a, rv) {
  const R = g.L
  const c = 0.5 + 0.5 * Math.sin(g.ph)
  const bw = R * (1 - 0.15 * c)
  const bh = R * (0.7 + 0.18 * c)
  const glow = Math.min(1, (g.deep ? 0.45 : 0) + g.flare + rv * 0.4)
  const col = g.deep ? GLOW : PALE
  if (glow > 0.02) {
    const halo = ctx.createRadialGradient(0, -bh * 0.4, 0, 0, -bh * 0.4, R * 2.4)
    halo.addColorStop(0, 'rgba(134,227,255,0.22)')
    halo.addColorStop(1, 'rgba(134,227,255,0)')
    ctx.fillStyle = halo
    ctx.globalAlpha = a * glow
    ctx.fillRect(-R * 2.4, -bh * 0.4 - R * 2.4, R * 4.8, R * 4.8)
  }
  ctx.strokeStyle = col
  ctx.lineWidth = 0.9
  ctx.globalAlpha = a * (0.2 + glow * 0.25)
  ctx.beginPath()
  for (let i = 0; i < 7; i++) {
    const x0 = (-0.85 + (i * 1.7) / 6) * bw
    const len = R * (1.9 + ((i * 37) % 7) / 7)
    const s1 = Math.sin(g.ph - 1.2 + i * 0.9) * R * 0.22
    const s2 = Math.sin(g.ph - 2.4 + i * 0.6) * R * 0.3
    ctx.moveTo(x0, 0)
    ctx.bezierCurveTo(x0 + s1, len * 0.35, x0 - s2, len * 0.7, x0 + s1 * 0.5, len)
  }
  ctx.stroke()
  ctx.lineWidth = 2.2
  ctx.globalAlpha = a * (0.14 + glow * 0.2)
  ctx.beginPath()
  for (const k of [-0.18, 0.18]) {
    const x0 = k * bw
    ctx.moveTo(x0, -bh * 0.1)
    ctx.bezierCurveTo(
      x0 + Math.sin(g.ph - 1) * R * 0.15,
      R * 0.6,
      x0 - Math.sin(g.ph - 1.8) * R * 0.2,
      R,
      x0 + Math.sin(g.ph - 2.5) * R * 0.12,
      R * 1.35,
    )
  }
  ctx.stroke()
  const fill = ctx.createRadialGradient(0, -bh * 0.6, R * 0.05, 0, -bh * 0.3, bw * 1.15)
  fill.addColorStop(0, g.deep ? 'rgba(150,232,255,0.5)' : 'rgba(205,234,252,0.5)')
  fill.addColorStop(1, g.deep ? 'rgba(134,227,255,0.08)' : 'rgba(196,230,251,0.08)')
  ctx.fillStyle = fill
  ctx.globalAlpha = a * (0.55 + glow * 0.45)
  ctx.beginPath()
  ctx.moveTo(-bw, 0)
  ctx.bezierCurveTo(-bw * 1.02, -bh * 1.32, bw * 1.02, -bh * 1.32, bw, 0)
  for (let i = 1; i <= 5; i++) {
    const x1 = bw - (2 * bw * i) / 5
    ctx.quadraticCurveTo(x1 + bw / 5, R * 0.12, x1, 0)
  }
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = col
  ctx.lineWidth = 1
  ctx.globalAlpha = a * (0.32 + glow * 0.4)
  ctx.stroke()
}

// Paus sperma: kepala kotak yang besar, berenang pelan jauh di belakang.
function drawPaus(ctx, g, env, a, rv) {
  const L = g.L
  const H = L * 0.2
  const beat = Math.sin(g.ph) * H * 0.3
  ctx.fillStyle = INK
  ctx.globalAlpha = a * (0.4 + rv * 0.2)
  ctx.beginPath()
  ctx.moveTo(L * 0.5, -H * 0.38)
  ctx.quadraticCurveTo(L * 0.52, -H * 0.1, L * 0.49, H * 0.12)
  ctx.quadraticCurveTo(L * 0.47, H * 0.34, L * 0.36, H * 0.36)
  ctx.lineTo(L * 0.18, H * 0.4)
  ctx.bezierCurveTo(L * 0.02, H * 0.58, -L * 0.2, H * 0.42, -L * 0.36, H * 0.1 + beat * 0.3)
  ctx.lineTo(-L * 0.42, H * 0.04 + beat * 0.6)
  ctx.quadraticCurveTo(-L * 0.47, H * 0.2 + beat, -L * 0.53, H * 0.14 + beat * 1.15)
  ctx.quadraticCurveTo(-L * 0.49, -H * 0.02 + beat, -L * 0.42, -H * 0.06 + beat * 0.6)
  ctx.bezierCurveTo(-L * 0.3, -H * 0.3, -L * 0.1, -H * 0.42, L * 0.06, -H * 0.5)
  ctx.quadraticCurveTo(L * 0.3, -H * 0.56, L * 0.5, -H * 0.38)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(L * 0.24, H * 0.26)
  ctx.quadraticCurveTo(L * 0.16, H * 0.62, L * 0.1, H * 0.58)
  ctx.quadraticCurveTo(L * 0.15, H * 0.36, L * 0.2, H * 0.2)
  ctx.fill()
}

// Cumi berenang dengan semburan: ujung mantel di depan, lengan merapat saat melaju.
function drawCumi(ctx, g, env, a, rv) {
  const L = g.L
  const open = 1 - (g.jet ?? 0)
  ctx.fillStyle = '#c9d6ee'
  ctx.globalAlpha = a * (0.17 + rv * 0.22 + g.flare * 0.2)
  ctx.beginPath()
  ctx.moveTo(L * 0.5, 0)
  ctx.quadraticCurveTo(L * 0.22, -L * 0.13, -L * 0.08, -L * 0.085)
  ctx.lineTo(-L * 0.08, L * 0.085)
  ctx.quadraticCurveTo(L * 0.22, L * 0.13, L * 0.5, 0)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(L * 0.5, 0)
  ctx.lineTo(L * 0.3, -L * 0.15)
  ctx.lineTo(L * 0.2, 0)
  ctx.lineTo(L * 0.3, L * 0.15)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(-L * 0.13, 0, L * 0.06, L * 0.065, 0, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = '#c9d6ee'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const k = (i - 3.5) / 3.5
    const len = L * (i === 2 || i === 5 ? 0.62 : 0.42)
    const ey = k * L * (0.03 + 0.09 * open) + Math.sin(g.ph * 2 + i) * L * 0.015
    ctx.moveTo(-L * 0.18, k * L * 0.03)
    ctx.quadraticCurveTo(-L * 0.18 - len * 0.5, ey * 0.6, -L * 0.18 - len, ey)
  }
  ctx.stroke()
  ctx.fillStyle = '#0a1a2a'
  ctx.globalAlpha = a * 0.5
  ctx.beginPath()
  ctx.arc(-L * 0.12, -L * 0.02, L * 0.024, 0, TAU)
  ctx.fill()
}

// Ikan pemancing: hampir tak terlihat, kecuali umpan bercahaya di ujung tangkainya.
function drawPemancing(ctx, g, env, a, rv) {
  const L = g.L
  const wag = Math.sin(g.ph * 1.4) * L * 0.03
  ctx.fillStyle = '#010509'
  ctx.globalAlpha = a * 0.9
  ctx.beginPath()
  ctx.moveTo(L * 0.4, -L * 0.04)
  ctx.bezierCurveTo(L * 0.34, -L * 0.34, -L * 0.16, -L * 0.36, -L * 0.3, -L * 0.07)
  ctx.lineTo(-L * 0.5, -L * 0.2 + wag)
  ctx.lineTo(-L * 0.45, wag * 0.6)
  ctx.lineTo(-L * 0.5, L * 0.18 + wag)
  ctx.lineTo(-L * 0.3, L * 0.07)
  ctx.bezierCurveTo(-L * 0.16, L * 0.33, L * 0.3, L * 0.34, L * 0.46, L * 0.15)
  ctx.lineTo(L * 0.26, L * 0.05)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = RIM
  ctx.lineWidth = 1
  ctx.globalAlpha = a * (0.16 + rv * 0.45 + g.flare * 0.3)
  ctx.stroke()
  ctx.strokeStyle = '#d9ecf8'
  ctx.globalAlpha = a * (0.22 + rv * 0.5 + g.flare * 0.3)
  ctx.beginPath()
  for (let i = 0; i < 5; i++) {
    const u = i / 4
    const x = L * (0.39 - u * 0.12)
    const y = L * (-0.035 + u * 0.06)
    ctx.moveTo(x, y)
    ctx.lineTo(x - L * 0.01, y + L * 0.045)
    const x2 = L * (0.45 - u * 0.17)
    const y2 = L * (0.145 - u * 0.08)
    ctx.moveTo(x2, y2)
    ctx.lineTo(x2 + L * 0.005, y2 - L * 0.05)
  }
  ctx.stroke()
  ctx.fillStyle = '#9fc4de'
  ctx.globalAlpha = a * (0.3 + rv * 0.4)
  ctx.beginPath()
  ctx.arc(L * 0.22, -L * 0.12, L * 0.025, 0, TAU)
  ctx.fill()
  const lx = L * 0.56 + Math.sin(g.ph) * L * 0.03
  const ly = -L * 0.46 + Math.cos(g.ph * 0.8) * L * 0.03
  ctx.strokeStyle = RIM
  ctx.lineWidth = 1.2
  ctx.globalAlpha = a * (0.28 + rv * 0.4)
  ctx.beginPath()
  ctx.moveTo(L * 0.18, -L * 0.29)
  ctx.quadraticCurveTo(L * 0.3, -L * 0.62, lx, ly)
  ctx.stroke()
  const lure = clamp(0.55 + 0.2 * Math.sin(g.ph * 1.7) + g.lure * 0.35 + g.flare * 0.5, 0, 1.4)
  const r = L * 0.34
  const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, r)
  halo.addColorStop(0, 'rgba(160,242,255,0.6)')
  halo.addColorStop(0.3, 'rgba(110,220,255,0.18)')
  halo.addColorStop(1, 'rgba(110,220,255,0)')
  ctx.fillStyle = halo
  ctx.globalAlpha = Math.min(1, a * lure)
  ctx.beginPath()
  ctx.arc(lx, ly, r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ecfdff'
  ctx.globalAlpha = Math.min(1, a * (0.7 + lure * 0.3))
  ctx.beginPath()
  ctx.arc(lx, ly, Math.max(1.5, L * 0.024), 0, TAU)
  ctx.fill()
}

// Ikan siput: ikan pucat bening yang hidup paling dalam (lebih dari 8.000 m).
function drawSiput(ctx, g, env, a, rv) {
  const L = g.L
  const w = Math.sin(g.ph) * L * 0.06
  const k = g.flare * 0.2 + rv * 0.25
  ctx.fillStyle = '#e4dcf0'
  // Sirip yang menyatu dari punggung, ekor, sampai perut.
  ctx.globalAlpha = a * (0.1 + k * 0.6)
  ctx.beginPath()
  ctx.moveTo(L * 0.2, -L * 0.15)
  ctx.quadraticCurveTo(-L * 0.2, -L * 0.18 + w * 0.3, -L * 0.5, w)
  ctx.quadraticCurveTo(-L * 0.2, L * 0.18 + w * 0.3, L * 0.15, L * 0.15)
  ctx.closePath()
  ctx.fill()
  // Badan: kepala besar membulat, menipis ke ekor.
  ctx.globalAlpha = a * (0.22 + k)
  ctx.beginPath()
  ctx.moveTo(L * 0.5, L * 0.01)
  ctx.bezierCurveTo(L * 0.5, -L * 0.15, L * 0.3, -L * 0.17, L * 0.12, -L * 0.12)
  ctx.quadraticCurveTo(-L * 0.18, -L * 0.06 + w * 0.3, -L * 0.46, w)
  ctx.quadraticCurveTo(-L * 0.18, L * 0.07 + w * 0.3, L * 0.12, L * 0.12)
  ctx.bezierCurveTo(L * 0.3, L * 0.17, L * 0.5, L * 0.15, L * 0.5, L * 0.01)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(L * 0.22, L * 0.05)
  ctx.quadraticCurveTo(L * 0.1, L * 0.18, L * 0.03, L * 0.13)
  ctx.quadraticCurveTo(L * 0.12, L * 0.07, L * 0.22, L * 0.05)
  ctx.fill()
  ctx.fillStyle = '#0a1a2a'
  ctx.globalAlpha = a * 0.5
  ctx.beginPath()
  ctx.arc(L * 0.36, -L * 0.04, L * 0.03, 0, TAU)
  ctx.fill()
}

// Ukuran kotak kontak per jenis, dalam kelipatan L: [setengah lebar, atas, bawah].
const KINDS = {
  teri: { name: 'Ikan teri', school: [16, 26], few: [10, 15], size: 14, speed: [16, 28], spread: [2.6, 0.9], wag: 11, body: drawTeri },
  tongkol: { name: 'Ikan tongkol', school: [5, 8], few: [4, 6], size: 40, speed: [28, 40], spread: [9, 3], wag: 7, body: drawTongkol },
  lentera: { name: 'Ikan lentera', school: [7, 12], few: [5, 8], size: 18, speed: [8, 14], spread: [7, 4], wag: 8, body: drawLentera },
  penyu: { name: 'Penyu hijau', size: 66, speed: [12, 17], rate: 1.5, box: [0.55, 0.3, 0.3], draw: drawPenyu },
  pari: { name: 'Pari manta', size: 120, speed: [14, 20], rate: 1.1, box: [0.42, 0.5, 0.5], draw: drawPari },
  ubur: { name: 'Ubur-ubur', size: 18, speed: [3, 7], rate: 1.7, box: [1, 1, 2.6], draw: drawUbur },
  paus: { name: 'Paus sperma', size: 320, speed: [9, 12], rate: 0.8, box: [0.53, 0.14, 0.14], draw: drawPaus },
  cumi: { name: 'Cumi-cumi', size: 46, speed: [14, 20], rate: 0.9, box: [0.62, 0.2, 0.2], draw: drawCumi },
  pemancing: { name: 'Ikan pemancing', size: 72, speed: [2, 4], rate: 1, box: [0.55, 0.62, 0.36], draw: drawPemancing },
  siput: { name: 'Ikan siput', size: 40, speed: [5, 8], rate: 2.2, box: [0.52, 0.2, 0.2], draw: drawSiput },
}

function makeGroup([kind, f, layerName, at], { w, h, S, few, home }) {
  const K = KINDS[kind]
  const layer = LAYERS[layerName]
  const R = Math.random
  const dir = R() < 0.5 ? -1 : 1
  const shrink = few ? 0.8 : 1
  const scale = layer.scale * shrink * (0.88 + R() * 0.24)
  const depth = home ? f : PAGE_DEPTH
  const g = {
    kind,
    K,
    layer,
    f,
    dir,
    face: dir,
    tilt: 0,
    scale,
    L: K.size * scale,
    speed: lerp(K.speed[0], K.speed[1], R()) * layer.speed * shrink,
    ax: R() * w,
    oy: (R() - 0.5) * h * 0.64,
    lx: 0,
    ly: 0,
    lvx: 0,
    lvy: 0,
    ph: R() * TAU,
    p: R() * TAU,
    contact: -99,
    flare: 0,
    lure: 0,
    x: 0,
    y: 0,
    box: { x0: 0, y0: 0, x1: 0, y1: 0 },
    visible: false,
    count: 1,
    meters: depthText(metersAt(depth) * (0.88 + R() * 0.24)),
    deep: depth >= 0.5,
    light: clamp(1 - depth / 0.45, 0, 1), // seberapa banyak cahaya matahari yang masih sampai
  }
  if (at) {
    g.ax = at[0] * w
    g.oy = at[1] * h - (h / 2 + layer.par * f * S)
  }
  if (K.school) {
    const [lo, hi] = few ? K.few : K.school
    const n = Math.round(lerp(lo, hi, R()))
    const rx = (24 + n * K.spread[0]) * scale
    const ry = (10 + n * K.spread[1]) * scale
    g.count = n
    g.fish = Array.from({ length: n }, () => {
      const an = R() * TAU
      const rr = Math.sqrt(R())
      const hx = Math.cos(an) * rr * rx
      const hy = Math.sin(an) * rr * ry
      return { hx, hy, x: hx, y: hy, vx: 0, vy: 0, ang: dir > 0 ? 0 : Math.PI, wp: R() * TAU, p: R() * TAU, L: g.L * (0.85 + R() * 0.3) }
    })
    g.margin = rx + g.L + 40
  } else {
    g.margin = g.L * 0.8 + 40
  }
  g.vx = g.speed * dir
  return g
}

function updateSchool(g, env) {
  const { dt, t } = env
  const max = 260 * g.layer.speed + 60
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const fi of g.fish) {
    const tx = fi.hx + Math.sin(t * 0.45 + fi.p) * 7 * g.scale
    const ty = fi.hy + Math.cos(t * 0.38 + fi.p * 1.7) * 4 * g.scale
    let ax = (tx - fi.x) * 2.4 - fi.vx * 2.1
    let ay = (ty - fi.y) * 2.4 - fi.vy * 2.1
    if (env.pointer) {
      const dx = g.x + fi.x - env.px
      const dy = g.y + fi.y - env.py
      const d2 = dx * dx + dy * dy
      const r = FLEE_R * (0.6 + 0.4 * g.layer.scale)
      if (d2 < r * r && d2 > 0.01) {
        const d = Math.sqrt(d2)
        const k = 1800 * (1 - d / r) * g.layer.speed
        ax += (dx / d) * k
        ay += (dy / d) * k
      }
    }
    fi.vx += ax * dt
    fi.vy += ay * dt
    const sp = Math.hypot(fi.vx, fi.vy)
    if (sp > max) {
      fi.vx *= max / sp
      fi.vy *= max / sp
    }
    fi.x += fi.vx * dt
    fi.y += fi.vy * dt
    const wx = g.vx + fi.vx
    const wy = fi.vy
    fi.ang += wrapAngle(Math.atan2(wy, wx) - fi.ang) * Math.min(1, dt * 7)
    fi.wp += dt * (g.K.wag + Math.hypot(wx, wy) * 0.08)
    const half = fi.L / 2
    x0 = Math.min(x0, fi.x - half)
    x1 = Math.max(x1, fi.x + half)
    y0 = Math.min(y0, fi.y - half * 0.5)
    y1 = Math.max(y1, fi.y + half * 0.5)
  }
  g.box.x0 = g.x + x0
  g.box.x1 = g.x + x1
  g.box.y0 = g.y + y0
  g.box.y1 = g.y + y1
}

function updateSingle(g, env) {
  const { dt } = env
  let tx = 0
  let ty = 0
  let k = 1.1
  g.lure = Math.max(0, g.lure - dt)
  if (env.pointer && g.kind !== 'paus') {
    const dx = g.x - env.px
    const dy = g.y - env.py
    const d = Math.hypot(dx, dy) || 1
    if (g.kind === 'pemancing') {
      // Penasaran: mendekat pelan ke kursor dan umpannya makin terang.
      if (d < 340) {
        const lim = 130 * g.scale
        tx = clamp(g.lx - (dx / d) * (d - 110), -lim, lim)
        ty = clamp(g.ly - (dy / d) * (d - 110), -lim, lim)
        k = 0.25
        g.lure = Math.min(1, g.lure + dt * 3 * (1 - d / 340))
        g.face = env.px > g.x ? 1 : -1
      }
    } else if (d < FLEE_R * 1.2) {
      const push = 700 * (1 - d / (FLEE_R * 1.2))
      g.lvx += (dx / d) * push * dt
      g.lvy += (dy / d) * push * dt
    }
  }
  g.lvx += ((tx - g.lx) * k - g.lvx * 1.5) * dt
  g.lvy += ((ty - g.ly) * k - g.lvy * 1.5) * dt
  g.lx += g.lvx * dt
  g.ly += g.lvy * dt
  const vx = g.vx + g.lvx
  if (g.kind !== 'pemancing' || !env.pointer) {
    if (Math.abs(vx) > 4) g.face = vx > 0 ? 1 : -1
  }
  if (g.kind === 'ubur') g.tilt = Math.sin(env.t * 0.4 + g.p) * 0.12 + clamp(g.lvx * 0.004, -0.2, 0.2)
  else g.tilt = clamp(Math.atan2(g.lvy, Math.abs(vx) + 20), -0.4, 0.4)
  const [hw, top, bottom] = g.K.box
  g.box.x0 = g.x - hw * g.L
  g.box.x1 = g.x + hw * g.L
  g.box.y0 = g.y - top * g.L
  g.box.y1 = g.y + bottom * g.L
}

function startle(g, x, y) {
  g.flare = 1
  if (g.fish) {
    for (const fi of g.fish) {
      const dx = g.x + fi.x - x
      const dy = g.y + fi.y - y
      const d = Math.hypot(dx, dy) || 1
      fi.vx += (dx / d) * 230
      fi.vy += (dy / d) * 230
    }
  } else if (g.kind !== 'pemancing' && g.kind !== 'paus') {
    const dx = g.x - x
    const dy = g.y - y
    const d = Math.hypot(dx, dy) || 1
    g.lvx += (dx / d) * 90
    g.lvy += (dy / d) * 90
  }
}

function drawContact(ctx, g, env) {
  const age = env.t - g.contact
  if (age < 0 || age > CONTACT_S) return
  const fade = Math.min(1, age / 0.18) * Math.min(1, (CONTACT_S - age) / 0.6)
  const pad = 7
  const x0 = g.box.x0 - pad
  const y0 = g.box.y0 - pad
  const x1 = g.box.x1 + pad
  const y1 = g.box.y1 + pad
  const c = Math.min(9, (x1 - x0) / 3, (y1 - y0) / 3)
  ctx.globalAlpha = fade * 0.85
  ctx.strokeStyle = '#e6eff5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x0, y0 + c)
  ctx.lineTo(x0, y0)
  ctx.lineTo(x0 + c, y0)
  ctx.moveTo(x1 - c, y0)
  ctx.lineTo(x1, y0)
  ctx.lineTo(x1, y0 + c)
  ctx.moveTo(x1, y1 - c)
  ctx.lineTo(x1, y1)
  ctx.lineTo(x1 - c, y1)
  ctx.moveTo(x0 + c, y1)
  ctx.lineTo(x0, y1)
  ctx.lineTo(x0, y1 - c)
  ctx.stroke()
  const name = g.count > 1 ? `${g.K.name} ×${g.count}` : g.K.name
  const depth = ` · ${g.meters} m`
  ctx.font = '600 12px Barlow, system-ui, sans-serif'
  const nw = ctx.measureText(name).width
  ctx.font = '500 12px Barlow, system-ui, sans-serif'
  const dw = ctx.measureText(depth).width
  const tx = clamp(x0, 8, env.w - nw - dw - 8)
  const ty = y0 - 8 > 76 ? y0 - 8 : y1 + 17
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3.5
  ctx.strokeStyle = 'rgba(2,9,17,0.75)'
  ctx.font = '600 12px Barlow, system-ui, sans-serif'
  ctx.strokeText(name, tx, ty)
  ctx.fillStyle = '#e6eff5'
  ctx.fillText(name, tx, ty)
  ctx.font = '500 12px Barlow, system-ui, sans-serif'
  ctx.strokeText(depth, tx + nw, ty)
  ctx.fillStyle = '#9fd3ee'
  ctx.fillText(depth, tx + nw, ty)
}

export function createSeaLife() {
  let groups = []
  const pings = []

  return {
    populate({ w, h, S, home }) {
      const few = w < 640
      const cast = home ? HOME_CAST : PAGE_CAST
      groups = cast.filter((c) => !few || c[2] !== 'far' || c[1] > 0.1).map((c) => makeGroup(c, { w, h, S, few, home }))
      pings.length = 0
    },

    ping(x, y, env) {
      pings.push({ x, y, t0: env.t, max: Math.min(900, Math.hypot(env.w, env.h) * 0.7), hit: new Set() })
    },

    update(env) {
      const { dt, t } = env
      for (const g of groups) {
        if (g.kind === 'cumi') {
          g.jet = Math.max(0, Math.sin(g.ph)) ** 3
          g.vx = g.dir * g.speed * (0.25 + 2.2 * g.jet)
        }
        g.ph += dt * (g.K.rate ?? 1)
        g.flare = Math.max(0, g.flare - dt * 0.6)
        g.ax += g.vx * dt
        if (g.vx > 0 && g.ax - g.margin > env.w) g.ax = -g.margin
        else if (g.vx < 0 && g.ax + g.margin < 0) g.ax = env.w + g.margin
        const bob = g.kind === 'ubur' ? -Math.sin(g.ph - 0.6) * g.L * 0.35 : Math.sin(t * 0.35 + g.p) * 10 * g.scale
        g.x = g.ax + g.lx
        g.y = env.h / 2 + g.layer.par * (g.f * env.S - env.sy) + g.oy + bob + g.ly
        // Di beranda, makhluk memudar saat kedalaman layar jauh dari zonanya,
        // supaya ikan pemancing tidak muncul di zona cahaya.
        g.vis = env.home ? clamp(1 - (Math.abs(g.f - env.view) - 0.15) / 0.15, 0, 1) : 1
        g.visible = g.vis > 0.01 && g.y > -g.margin - 120 && g.y < env.h + g.margin + 120
        if (!g.visible) continue
        if (g.fish) updateSchool(g, env)
        else updateSingle(g, env)
      }
      for (let i = pings.length - 1; i >= 0; i--) {
        const p = pings[i]
        const r = (t - p.t0) * PING_SPEED
        if (r > p.max) {
          pings.splice(i, 1)
          continue
        }
        for (const g of groups) {
          if (!g.visible || g.vis < 0.3 || p.hit.has(g)) continue
          const cx = (g.box.x0 + g.box.x1) / 2
          const cy = (g.box.y0 + g.box.y1) / 2
          if (cx < 0 || cx > env.w || cy < 0 || cy > env.h) continue
          const rad = Math.max(g.box.x1 - g.box.x0, g.box.y1 - g.box.y0) / 2
          if (r >= Math.hypot(cx - p.x, cy - p.y) - rad) {
            p.hit.add(g)
            startle(g, p.x, p.y)
            // Hanya makhluk yang terlihat di air yang diberi tanda, bukan yang tertutup panel.
            if (env.overWater(cx, cy)) g.contact = t
          }
        }
      }
    },

    draw(ctx, env, layerName) {
      const layer = LAYERS[layerName]
      for (const g of groups) {
        if (g.layer !== layer || !g.visible) continue
        const a = layer.alpha * g.vis
        if (g.fish) {
          for (const fi of g.fish) {
            const x = g.x + fi.x
            const y = g.y + fi.y
            if (x < -40 || x > env.w + 40 || y < -40 || y > env.h + 40) continue
            const rv = env.reveal(x, y)
            ctx.save()
            ctx.translate(x, y)
            ctx.rotate(fi.ang)
            if (Math.cos(fi.ang) < 0) ctx.scale(1, -1)
            g.K.body(ctx, fi, g, env, a, rv)
            ctx.restore()
          }
        } else {
          if (g.box.x1 < -60 || g.box.x0 > env.w + 60 || g.box.y1 < -60 || g.box.y0 > env.h + 60) continue
          const rv = env.reveal(g.x, g.y)
          ctx.save()
          ctx.translate(g.x, g.y)
          if (g.face < 0) ctx.scale(-1, 1)
          ctx.rotate(g.tilt)
          g.K.draw(ctx, g, env, a, rv)
          ctx.restore()
        }
      }
      ctx.globalAlpha = 1
    },

    drawOverlay(ctx, env) {
      for (const p of pings) {
        const age = env.t - p.t0
        const r = age * PING_SPEED
        const k = 1 - r / p.max
        ctx.strokeStyle = '#bfe6ff'
        ctx.lineWidth = 1.5
        ctx.globalAlpha = 0.6 * k
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, TAU)
        ctx.stroke()
        if (r > 30) {
          ctx.lineWidth = 1
          ctx.globalAlpha = 0.25 * k
          ctx.beginPath()
          ctx.arc(p.x, p.y, r - 26, 0, TAU)
          ctx.stroke()
        }
        if (age < 0.4) {
          ctx.fillStyle = '#bfe6ff'
          ctx.globalAlpha = 0.5 * (1 - age / 0.4)
          ctx.beginPath()
          ctx.arc(p.x, p.y, 3 + age * 20, 0, TAU)
          ctx.fill()
        }
      }
      for (const g of groups) if (g.visible) drawContact(ctx, g, env)
      ctx.globalAlpha = 1
    },
  }
}

export { TORCH_R }

// Kirim ping sonar dari titik tertentu di layar (dipakai tombol "Kirim ping" di beranda).
export function sendPing(x, y) {
  window.dispatchEvent(new CustomEvent('sonar:ping', { detail: { x, y } }))
}
