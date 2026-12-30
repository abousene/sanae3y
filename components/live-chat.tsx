'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** يسأل الخادم كل بضع ثوانٍ، ويعلّم المحادثة مقروءة، ويحدّث الصفحة عند وصول جديد. */
export function LiveChat({ id, lastId, otherRead }: { id: string; lastId: number; otherRead: number }) {
  const router = useRouter()
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible') return
      const res = await fetch(`/api/chat/${id}`, { method: 'POST' }).catch(() => null)
      if (!res?.ok) return
      const state = (await res.json()) as { lastId: number; otherRead: number }
      if (state.lastId !== lastId || state.otherRead !== otherRead) router.refresh()
    }
    check()
    const timer = setInterval(check, 4000)
    return () => clearInterval(timer)
  }, [id, lastId, otherRead, router])
  return null
}
