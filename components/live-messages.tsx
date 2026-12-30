'use client'

import { useEffect, useRef, useState } from 'react'
import { cairoTime } from '@/lib/chat'
import type { Message } from '@/services/chat'

type Props = { id: string; me: string; otherName: string; initial: Message[]; otherRead: number; live: boolean }

/** يدمج بالمعرّف، ويبقي رابط الصورة القديم حتى لا يعاد تحميلها. */
function merge(current: Message[], incoming: Message[]) {
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const m of incoming) if (!byId.has(m.id)) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.id - b.id)
}

/**
 * قائمة الرسائل. تسأل الخادم كل بضع ثوانٍ وتضيف الجديد مباشرة دون إعادة تحميل الصفحة،
 * ويعلّم السؤال نفسه المحادثة مقروءة.
 */
export function LiveMessages({ id, me, otherName, initial, otherRead, live }: Props) {
  const [state, setState] = useState({ messages: initial, otherRead })
  const latest = useRef(state)
  latest.current = state

  // ما يأتي من الخادم بعد الإرسال
  useEffect(() => {
    setState((s) => ({ messages: live ? merge(s.messages, initial) : initial, otherRead: Math.max(s.otherRead, otherRead) }))
  }, [initial, otherRead, live])

  useEffect(() => {
    if (!live) return
    let busy = false
    const check = async () => {
      if (busy || document.visibilityState !== 'visible') return
      busy = true
      try {
        const { messages, otherRead } = latest.current
        const res = await fetch(`/api/chat/${id}?last=${messages.at(-1)?.id ?? 0}&read=${otherRead}`, {
          method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(10_000),
        })
        if (!res.ok) return
        const next = (await res.json()) as { otherRead: number; messages?: Message[] }
        if (next.messages) setState((s) => ({ messages: merge(s.messages, next.messages!), otherRead: next.otherRead }))
      } catch {
        // انقطاع مؤقت: نعيد المحاولة في المرة القادمة
      } finally {
        busy = false
      }
    }
    check()
    const timer = setInterval(check, 3000)
    // الهاتف يوقف المؤقت والصفحة مخفية، فنسأل فور العودة إليها
    const events = ['focus', 'pageshow', 'online'] as const
    for (const e of events) window.addEventListener(e, check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      for (const e of events) window.removeEventListener(e, check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [id, live])

  return (
    <ul className="space-y-2" aria-live="polite">
      {state.messages.map((m) => {
        const mine = m.sender_id === me
        return (
          <li key={m.id} className={`w-fit max-w-[85%] rounded-2xl p-3 ${mine ? 'ms-auto bg-brand-100' : 'border border-brand-100 bg-white'}`}>
            <span className="sr-only">{mine ? 'أنت' : otherName}: </span>
            {m.body && <p className="whitespace-pre-line break-words">{m.body}</p>}
            {m.image && <img src={m.image} alt="صورة مرسلة" className="max-h-72 rounded-xl" />}
            <p className="text-xs text-muted" suppressHydrationWarning>
              {cairoTime(m.created_at)}
              {mine && (m.id <= state.otherRead ? ' · ✓✓ قُرئت' : ' · ✓ أُرسلت')}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
