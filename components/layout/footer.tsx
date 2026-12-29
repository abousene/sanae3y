import Link from 'next/link'
import { policies } from '@/lib/content'
import { navLinks } from './links'

export function Footer() {
  const links = [
    ...navLinks,
    { href: '/terms', label: 'الشروط والأحكام' },
    { href: '/privacy', label: 'سياسة الخصوصية' },
    ...Object.entries(policies).map(([slug, p]) => ({ href: `/policies/${slug}`, label: p.title })),
  ]
  return (
    <footer className="bg-brand-900 text-brand-100">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="mb-3 font-semibold text-white">صنايعي — للصنايعية الأفراد فقط</p>
        <nav aria-label="روابط التذييل" className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map((l) => <Link key={l.href} href={l.href} className="py-1 hover:text-white">{l.label}</Link>)}
        </nav>
      </div>
    </footer>
  )
}
