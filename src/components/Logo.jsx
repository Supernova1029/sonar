export default function Logo({ className = '' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#0b2a47" />
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#2dd4bf" strokeOpacity=".35" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="6" fill="none" stroke="#2dd4bf" strokeOpacity=".6" strokeWidth="1.5" />
      <path d="M16 16 L16 1.5 A14.5 14.5 0 0 1 28.56 8.75 Z" fill="#2dd4bf" fillOpacity=".35" />
      <circle cx="16" cy="16" r="2.4" fill="#5eead4" />
      <circle cx="22.5" cy="9.5" r="1.6" fill="#84b9f3" />
    </svg>
  )
}
