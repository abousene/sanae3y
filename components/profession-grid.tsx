import Link from 'next/link'
import type { Profession } from '@/lib/professions'

/** مربعات المهن: أيقونة واسم. */
export function ProfessionGrid({ items }: { items: Profession[] }) {
  return (
    <ul className="grid grid-cols-3 gap-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((p) => (
        <li key={p.slug}>
          <Link href={`/categories/${p.slug}`} className="flex h-full flex-col items-center gap-2 rounded-2xl border border-brand-100 bg-white px-1 py-3 text-center shadow-sm hover:bg-brand-50">
            <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-brand-100 text-3xl">{p.icon}</span>
            <span className="text-sm font-bold leading-tight">{p.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
