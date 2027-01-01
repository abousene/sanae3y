import Link from 'next/link'

const groups: { title: string; links: [string, string][] }[] = [
  { title: 'تصفح', links: [['/categories', 'التصنيفات'], ['/search', 'البحث'], ['/services', 'الطلبات والخدمات'], ['/community', 'المجتمع']] },
  { title: 'عن صنايعي', links: [['/about', 'من نحن'], ['/how-it-works', 'كيف تعمل'], ['/faq', 'الأسئلة الشائعة'], ['/contact', 'اتصل بنا']] },
]
const legal: [string, string][] = [['/terms', 'الشروط والأحكام'], ['/privacy', 'سياسة الخصوصية']]

const link = 'flex min-h-11 items-center hover:text-white'

export function Footer() {
  return (
    <footer className="bg-brand-900 text-brand-100">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <p className="mb-4 font-semibold text-white">صنايعي — للصنايعية الأفراد فقط</p>
        <nav aria-label="روابط التذييل">
          <div className="grid grid-cols-2 gap-6 md:max-w-xl">
            {groups.map((g) => (
              <div key={g.title}>
                <h2 className="mb-1 text-sm font-bold text-accent-400">{g.title}</h2>
                <ul>{g.links.map(([href, label]) => <li key={href}><Link href={href} className={link}>{label}</Link></li>)}</ul>
              </div>
            ))}
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-6 border-t border-white/15 pt-3 text-sm md:justify-start">
            {legal.map(([href, label]) => <li key={href}><Link href={href} className={link}>{label}</Link></li>)}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
