import Link from 'next/link'
import type { Profession } from '@/lib/professions'
import { Card } from './ui/display'

export function ProfessionGrid({ items }: { items: Profession[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <li key={p.slug}>
          <Link href={`/categories/${p.slug}`} className="block h-full rounded-2xl hover:shadow-md">
            <Card title={p.name} icon={p.icon}>{p.description}</Card>
          </Link>
        </li>
      ))}
    </ul>
  )
}
