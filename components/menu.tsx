import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './ui/icons'

const tile = 'flex min-h-16 items-center gap-3 px-4 py-3'
const bubble = 'flex size-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700'

export function Menu({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-2xl px-4 pt-5">
      <h2 className="mb-2 px-1 font-extrabold text-muted">{title}</h2>
      <div className="divide-y divide-brand-100 overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-sm">{children}</div>
    </section>
  )
}

export function MenuLink({ href, icon, title, hint }: { href: string; icon: IconName; title: string; hint?: string }) {
  return (
    <Link href={href} className={`${tile} hover:bg-brand-50`}>
      <span className={bubble}><Icon name={icon} /></span>
      <span className="flex-1">
        <span className="block font-bold">{title}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <Icon name="chevron" className="size-4 text-muted" />
    </Link>
  )
}

/** إعداد يُفتح عند الضغط عليه. */
export function MenuPanel({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className={`${tile} cursor-pointer list-none hover:bg-brand-50 [&::-webkit-details-marker]:hidden`}>
        <span className={bubble}><Icon name={icon} /></span>
        <span className="flex-1 font-bold">{title}</span>
        <Icon name="chevron" className="size-4 text-muted transition-transform group-open:-rotate-90" />
      </summary>
      <div className="border-t border-brand-100 bg-sand p-4">{children}</div>
    </details>
  )
}
