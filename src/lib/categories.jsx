import { Armchair, CircleHelp, Construction, LightbulbOff, Trash2, TreePine, Waves, Zap } from 'lucide-react'

// Harus sama dengan isi tabel public.categories. Bobot dipakai rumus kedalaman:
// kategori yang membahayakan keselamatan "tenggelam" lebih cepat.
export const CATEGORIES = [
  { id: 'jalan', label: 'Jalan rusak / berlubang', short: 'Jalan rusak', icon: Construction, weight: 1.5 },
  { id: 'kabel', label: 'Kabel atau tiang membahayakan', short: 'Kabel / tiang', icon: Zap, weight: 1.5 },
  { id: 'pohon', label: 'Pohon tumbang / rawan tumbang', short: 'Pohon rawan', icon: TreePine, weight: 1.5 },
  { id: 'drainase', label: 'Saluran air tersumbat / banjir', short: 'Saluran air', icon: Waves, weight: 1.2 },
  { id: 'penerangan', label: 'Lampu jalan mati', short: 'Lampu jalan', icon: LightbulbOff, weight: 1.2 },
  { id: 'sampah', label: 'Sampah menumpuk', short: 'Sampah', icon: Trash2, weight: 1.2 },
  { id: 'fasum', label: 'Fasilitas umum rusak', short: 'Fasilitas umum', icon: Armchair, weight: 1.0 },
  { id: 'lainnya', label: 'Lainnya', short: 'Lainnya', icon: CircleHelp, weight: 1.0 },
]

export const categoryById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))

export function CategoryIcon({ id, ...props }) {
  const Icon = categoryById[id]?.icon ?? CircleHelp
  return <Icon aria-hidden="true" {...props} />
}
