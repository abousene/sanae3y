'use client'

import { useId, useRef, type ReactNode } from 'react'
import { Button } from './button'

/** يعتمد على <dialog> الأصلي: حبس التركيز وإغلاق Escape من المتصفح. */
export function Modal({ trigger, title, children }: { trigger: string; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  return (
    <>
      <Button variant="outline" onClick={() => ref.current?.showModal()}>{trigger}</Button>
      <dialog ref={ref} aria-labelledby={id} className="m-auto w-[min(28rem,92vw)] rounded-2xl p-5 text-ink backdrop:bg-black/50">
        <h2 id={id} className="text-xl font-extrabold">{title}</h2>
        <div className="my-3">{children}</div>
        <Button onClick={() => ref.current?.close()}>إغلاق</Button>
      </dialog>
    </>
  )
}
