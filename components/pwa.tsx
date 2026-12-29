'use client'

import { useEffect, useState } from 'react'
import { Button } from './ui/button'

type InstallEvent = Event & { prompt: () => Promise<void> }

/** يسجل عامل الخدمة، ويعرض دعوة التثبيت حين يسمح المتصفح. */
export function Pwa() {
  const [event, setEvent] = useState<InstallEvent | null>(null)

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((e) => console.error('SW:', e))
    }
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvent(e as InstallEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (!event) return null
  return (
    <aside aria-label="تثبيت التطبيق" className="flex flex-wrap items-center justify-center gap-3 bg-brand-50 p-3">
      <p className="font-semibold">ثبّت صنايعي على هاتفك</p>
      <Button onClick={async () => { await event.prompt(); setEvent(null) }}>تثبيت</Button>
      <Button variant="outline" onClick={() => setEvent(null)}>لاحقًا</Button>
    </aside>
  )
}
