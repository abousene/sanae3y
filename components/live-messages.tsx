'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { clockTime, dayLabel } from '@/lib/chat'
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

  // ننزل لأحدث رسالة عند الفتح، وبعدها فقط إن كانت رسالتي أو كنت أصلًا في آخر المحادثة
  const end = useRef<HTMLDivElement>(null)
  const seen = useRef<number | null>(null)
  const last = state.messages.at(-1)
  useEffect(() => {
    if (!live || !last || !end.current || seen.current === last.id) return
    const first = seen.current === null
    const near = end.current.getBoundingClientRect().top < window.innerHeight + 200
    seen.current = last.id
    if (first || near || last.sender_id === me) end.current.scrollIntoView({ block: 'end' })
  }, [last, live, me])

  return (
    <>
      {state.messages.length === 0 && <p className="py-10 text-center text-muted">لا توجد رسائل بعد. اكتب أول رسالة.</p>}
      <ul className="space-y-1.5" aria-live="polite">
        {state.messages.map((m, i) => {
          const mine = m.sender_id === me
          const previous = state.messages[i - 1]
          const day = dayLabel(m.created_at)
          const newDay = !previous || dayLabel(previous.created_at) !== day
          const turn = newDay || previous.sender_id !== m.sender_id
          const read = m.id <= state.otherRead
          return (
            <Fragment key={m.id}>
              {newDay && (
                <li className="flex justify-center py-2">
                  <span className="rounded-full bg-brand-100 px-3 text-xs font-semibold text-brand-900" suppressHydrationWarning>{day}</span>
                </li>
              )}
              <li className={`w-fit max-w-[82%] rounded-2xl px-3 py-1.5 shadow-sm ${mine ? 'ms-auto bg-brand-700 text-white' : 'border border-brand-100 bg-white'} ${turn ? (mine ? 'rounded-se-md' : 'rounded-ss-md') : ''} ${turn && !newDay ? '!mt-4' : ''}`}>
                <span className="sr-only">{mine ? 'أنت' : otherName}: </span>
                {m.body && <p className="whitespace-pre-line break-words">{m.body}</p>}
                {m.image && <img src={m.image} alt="صورة مرسلة" onLoad={() => { if (live && m.id === last?.id) end.current?.scrollIntoView({ block: 'end' }) }} className="my-1 max-h-72 rounded-xl" />}
                <p className={`flex items-center justify-end gap-1 text-[0.7rem] ${mine ? 'text-brand-100' : 'text-muted'}`} suppressHydrationWarning>
                  <span suppressHydrationWarning>{clockTime(m.created_at)}</span>
                  {mine && (
                    <span title={read ? 'قُرئت' : 'أُرسلت'} className={read ? 'font-bold text-accent-400' : ''}>
                      {read ? '✓✓' : '✓'}<span className="sr-only"> {read ? 'قُرئت' : 'أُرسلت'}</span>
                    </span>
                  )}
                </p>
              </li>
            </Fragment>
          )
        })}
      </ul>
      <div ref={end} className="scroll-mb-[calc(9.5rem+env(safe-area-inset-bottom))] md:scroll-mb-20" />
    </>
  )
}
