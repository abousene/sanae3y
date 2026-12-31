'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'

// شريط تحميل أعلى الصفحة ووميض على ما ضُغط، حتى تظهر الصفحة التالية.
function Progress() {
  const path = usePathname()
  const search = useSearchParams()
  const [busy, setBusy] = useState(false)
  const pressed = useRef<Element | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const stop = useCallback(() => {
    clearTimeout(timer.current)
    pressed.current?.removeAttribute('data-loading')
    pressed.current = null
    setBusy(false)
  }, [])

  useEffect(stop, [path, search, stop])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const link = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const url = new URL(link.href)
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return
      stop()
      link.setAttribute('data-loading', '')
      pressed.current = link
      setBusy(true)
      // لو لم تتغير الصفحة لأي سبب، لا يبقى الشريط
      timer.current = setTimeout(stop, 10_000)
    }
    document.addEventListener('click', onClick, true)
    window.addEventListener('pageshow', stop)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('pageshow', stop)
    }
  }, [stop])

  return busy ? (
    <div role="progressbar" aria-label="جارٍ التحميل" className="fixed inset-x-0 top-0 z-50 h-1.5 overflow-hidden bg-brand-100">
      <div className="nav-progress h-full w-1/3 bg-accent-400" />
    </div>
  ) : null
}

export function NavProgress() {
  return <Suspense><Progress /></Suspense>
}
