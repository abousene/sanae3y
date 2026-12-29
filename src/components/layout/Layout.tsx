import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useAuth } from '../../features/auth/AuthProvider'

const nav = [
  { to: '/services', label: 'الخدمات' },
  { to: '/how-it-works', label: 'كيف تعمل' },
  { to: '/for-pros', label: 'للصنايعية' },
  { to: '/about', label: 'من نحن' },
  { to: '/faq', label: 'الأسئلة الشائعة' },
  { to: '/contact', label: 'تواصل معنا' },
]

const bottomNav = [
  { to: '/', label: 'الرئيسية', icon: '🏠' },
  { to: '/services', label: 'الخدمات', icon: '🧰' },
  { to: '/how-it-works', label: 'كيف تعمل', icon: '❓' },
  { to: '/account', label: 'حسابي', icon: '👤' },
]

function Logo() {
  return (
    <span className="flex items-center gap-2 text-xl font-extrabold text-brand-700">
      <img src="/favicon.svg" alt="" width="36" height="36" className="rounded-lg" />
      صنايعي
    </span>
  )
}

function Header() {
  const path = useLocation().pathname
  const { session } = useAuth()
  const [open, setOpen] = useState(false)

  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const linkClass = 'rounded-lg px-3 py-2 font-semibold hover:bg-brand-50 aria-[current=page]:text-brand-700 aria-[current=page]:bg-brand-50'

  return (
    <header className="sticky top-0 z-20 border-b border-brand-100 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" aria-label="صنايعي - الرئيسية"><Logo /></Link>
        <nav aria-label="التنقل الرئيسي" className="hidden gap-1 lg:flex">
          {nav.map((i) => <NavLink key={i.to} to={i.to} className={linkClass}>{i.label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-2">
          {session ? (
            <Link to="/account" className="rounded-xl bg-accent-400 px-4 py-2 font-semibold hover:bg-accent-500">حسابي</Link>
          ) : (
            <>
              <Link to="/login" className="hidden rounded-lg px-3 py-2 font-semibold text-brand-700 sm:block">دخول</Link>
              <Link to="/register" className="rounded-xl bg-accent-400 px-4 py-2 font-semibold hover:bg-accent-500">حساب جديد</Link>
            </>
          )}
          <button type="button" className="size-11 rounded-lg text-2xl lg:hidden" aria-label="القائمة" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            {open ? '✕' : '☰'}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="قائمة الهاتف" className="flex flex-col gap-1 border-t border-brand-100 bg-white p-3 lg:hidden">
          {nav.map((i) => <NavLink key={i.to} to={i.to} className={linkClass} onClick={() => setOpen(false)}>{i.label}</NavLink>)}
          <NavLink to={session ? '/account' : '/login'} className={linkClass} onClick={() => setOpen(false)}>{session ? 'حسابي' : 'دخول'}</NavLink>
        </nav>
      )}
    </header>
  )
}

function Footer() {
  return (
    <footer className="bg-brand-900 text-brand-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8">
        <p className="font-semibold text-white">صنايعي — للصنايعية الأفراد فقط</p>
        <nav aria-label="روابط التذييل" className="flex flex-wrap gap-x-5 gap-y-2">
          {[...nav, { to: '/terms', label: 'الشروط' }, { to: '/privacy', label: 'الخصوصية' }].map((i) => (
            <Link key={i.to} to={i.to} className="hover:text-white">{i.label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

function BottomNav() {
  return (
    <nav aria-label="التنقل السفلي" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-brand-100 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {bottomNav.map((i) => (
        <NavLink key={i.to} to={i.to} end className="flex flex-col items-center py-2 text-xs font-semibold text-muted aria-[current=page]:text-brand-700 aria-[current=page]:bg-brand-50">
          <span aria-hidden="true" className="text-xl">{i.icon}</span>
          {i.label}
        </NavLink>
      ))}
    </nav>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">تخطَّ إلى المحتوى</a>
      <Header />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
      <BottomNav />
    </div>
  )
}
