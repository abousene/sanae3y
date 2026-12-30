'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { navLinks } from './links'

export function Header() {
  const path = usePathname()
  const [open, setOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(false)

  // كوكي الجلسة لا يقرؤها المتصفح، فنسأل الخادم عن وجودها
  useEffect(() => {
    fetch('/api/session', { cache: 'no-store' }).then((r) => r.json()).then((s) => setSignedIn(s.signedIn === true), () => {})
  }, [path])

  useEffect(() => setOpen(false), [path])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const links = navLinks.map((l) => (
    <Link
      key={l.href}
      href={l.href}
      onClick={() => setOpen(false)}
      aria-current={path === l.href ? 'page' : undefined}
      className="rounded-lg px-3 py-2 font-semibold hover:bg-brand-50 aria-[current=page]:bg-brand-50 aria-[current=page]:text-brand-700"
    >
      {l.label}
    </Link>
  ))

  return (
    <header className="sticky top-0 z-20 border-b border-brand-100 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 text-xl font-extrabold text-brand-700">
          <Image src="/favicon.svg" alt="" width={36} height={36} unoptimized className="rounded-lg" />
          صنايعي
        </Link>
        <nav aria-label="التنقل الرئيسي" className="hidden gap-1 lg:flex">{links}</nav>
        <div className="flex items-center gap-1 sm:gap-2">
          {signedIn ? (
            <>
              <Link href="/requests" className="rounded-lg px-2 py-2 text-sm font-semibold text-brand-700 sm:text-base">الطلبات</Link>
              <Link href="/account" className="rounded-xl bg-accent-400 px-3 py-2 text-sm font-semibold hover:bg-accent-500 sm:text-base">حسابي</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-2 py-2 text-sm font-semibold text-brand-700 sm:text-base">دخول</Link>
              <Link href="/register" className="rounded-xl bg-accent-400 px-3 py-2 text-sm font-semibold hover:bg-accent-500 sm:text-base">حساب جديد</Link>
            </>
          )}
          <button type="button" className="size-11 rounded-lg text-2xl lg:hidden" aria-label="القائمة" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            <span aria-hidden="true">{open ? '✕' : '☰'}</span>
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="قائمة الهاتف" className="flex flex-col gap-1 border-t border-brand-100 p-3 lg:hidden">{links}</nav>
      )}
    </header>
  )
}
