'use client'

import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from 'react'
import { sendAction } from '@/app/actions/chat'
import type { State } from '@/app/actions/auth'
import { PhotoForm } from './photo-form'
import { Alert } from './ui/display'
import { Icon } from './ui/icons'

/** شريط الكتابة الثابت أسفل المحادثة. */
export function ChatComposer({ conversation }: { conversation: string }) {
  const [state, formAction, pending] = useActionState<State, FormData>(sendAction, {})
  const [attach, setAttach] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const sent = useRef('')

  // نفرغ الحقل بعد نجاح الإرسال فقط، ولا نمسح ما كُتب أثناء الانتظار
  useEffect(() => {
    if (state.ok !== undefined && field.current?.value === sent.current) field.current.value = ''
  }, [state])

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = field.current?.value ?? ''
    if (pending || !text.trim()) return
    sent.current = text
    const data = new FormData(event.currentTarget)
    startTransition(() => formAction(data))
  }

  return (
    <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 space-y-2 border-t border-brand-100 bg-white px-3 py-2 md:bottom-0 md:mx-0 md:rounded-t-2xl md:border-x">
      {attach && <div id="chat-photo" className="max-h-[45dvh] overflow-y-auto pb-2"><PhotoForm kind="chat" request={conversation} label="صورة للمحادثة" submit="إرسال الصورة" onDone={() => setAttach(false)} /></div>}
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      <div className="flex items-end gap-2">
        <button type="button" aria-label="إرسال صورة" aria-expanded={attach} aria-controls="chat-photo" onClick={() => setAttach(!attach)}
          className="flex size-12 shrink-0 items-center justify-center rounded-full text-brand-700 hover:bg-brand-50 aria-expanded:bg-brand-100">
          <Icon name="image" />
        </button>
        <form onSubmit={send} className="flex min-w-0 flex-1 items-end gap-2">
          <input type="hidden" name="conversation" value={conversation} />
          <label className="min-w-0 flex-1">
            <span className="sr-only">رسالتك</span>
            <textarea ref={field} name="body" rows={1} maxLength={1000} required placeholder="اكتب رسالة…"
              className="field-sizing-content block max-h-32 min-h-12 w-full resize-none rounded-3xl border border-slate-400 bg-white px-4 py-2.5 text-ink" />
          </label>
          {/* منع فقدان التركيز يبقي لوحة المفاتيح مفتوحة بعد الإرسال */}
          <button type="submit" aria-label="إرسال" disabled={pending} onPointerDown={(e) => e.preventDefault()}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white hover:bg-brand-900 disabled:opacity-60">
            {pending
              ? <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />
              : <Icon name="send" />}
          </button>
        </form>
      </div>
    </div>
  )
}
