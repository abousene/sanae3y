'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon, type IconName } from '../ui/icons'

const items: { href: string; label: string; icon: IconName; main?: boolean }[] = [
  { href: '/', label: 'الرئيسية', icon: 'home' },
  { href: '/search', label: 'البحث', icon: 'search' },
  { href: '/add', label: 'إضافة', icon: 'plus', main: true },
  { href: '/community', label: 'المجتمع', icon: 'users' },
  { href: '/account', label: 'حسابي', icon: 'user' },
]

export function BottomNav() {
  const path = usePathname()
  return (
    <nav aria-label="التنقل السفلي" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-brand-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? 'page' : undefined} className="group flex flex-col items-center py-1.5 text-xs font-semibold text-muted aria-[current=page]:text-brand-700">
          {i.main
            ? <span className="-mt-6 flex size-12 items-center justify-center rounded-full border-4 border-white bg-accent-400 text-ink shadow-md"><Icon name={i.icon} className="size-7" /></span>
            : <span className="rounded-full px-4 py-0.5 group-aria-[current=page]:bg-brand-100"><Icon name={i.icon} /></span>}
          {i.label}
        </Link>
      ))}
    </nav>
  )
}
