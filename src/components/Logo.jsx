// Pelampung oranye yang memancarkan gelombang sonar ke bawah, ke dalam air.
// Situs berlatar laut dalam, jadi gelombangnya terang; light={false} untuk latar terang.
export default function Logo({ className = '', light = true }) {
  const stroke = light ? '#e6eff5' : '#0b1820'
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="8" r="4.2" fill="#ff5a1f" />
      <path d="M22.93 12 A8 8 0 0 1 9.07 12" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M27.26 14.5 A13 13 0 0 1 4.74 14.5" fill="none" stroke={stroke} strokeOpacity=".55" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M30.72 16.5 A17 17 0 0 1 1.28 16.5" fill="none" stroke={stroke} strokeOpacity=".25" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}
