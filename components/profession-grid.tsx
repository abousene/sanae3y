import Link from 'next/link'
import type { professionGroups } from '@/lib/professions'

type Group = (typeof professionGroups)[number]

/** قسم مهن: بطاقة بعنوان، وتحتها مربعات بالأيقونة والاسم. */
export function ProfessionGroup({ group }: { group: Group }) {
  return (
    <section aria-labelledby={`${group.id}-title`} className="rounded-3xl border border-brand-100 bg-white p-3 shadow-sm">
      <div className="mb-3 flex items-center gap-3 px-1">
        <span aria-hidden="true" className="h-9 w-1.5 rounded-full bg-accent-400" />
        <div>
          <h3 id={`${group.id}-title`} className="text-lg font-extrabold leading-tight">{group.title}</h3>
          <p className="text-sm text-muted">{group.lead}</p>
        </div>
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {group.items.map((p) => (
          <li key={p.slug}>
            <Link href={`/categories/${p.slug}`} className="flex h-full flex-col items-center gap-2 rounded-2xl px-1 py-3 text-center hover:bg-brand-50">
              <span aria-hidden="true" className={`flex size-16 items-center justify-center rounded-2xl text-3xl ${group.tone}`}>{p.icon}</span>
              <span className="text-sm font-bold leading-tight">{p.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
