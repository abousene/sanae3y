'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/', label: 'الرئيسية', icon: '🏠' },
  { href: '/search', label: 'البحث', icon: '🔍' },
  { href: '/categories', label: 'التصنيفات', icon: '🧰' },
  { href: '/account', label: 'حسابي', icon: '👤' },
]

export function BottomNav() {
  const path = usePathname()
  return (
    <nav aria-label="التنقل السفلي" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-brand-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? 'page' : undefined} className="flex flex-col items-center py-2 text-xs font-semibold text-muted aria-[current=page]:bg-brand-50 aria-[current=page]:text-brand-700">
          <span aria-hidden="true" className="text-xl">{i.icon}</span>
          {i.label}
        </Link>
      ))}
    </nav>
  )
}
