import type { ReactNode } from 'react'

export function Card({ title, icon, children }: { title: string; icon?: string; children?: ReactNode }) {
  return (
    <div className="h-full rounded-2xl border border-brand-100 bg-white p-4">
      {icon && <div aria-hidden="true" className="mb-2 text-3xl">{icon}</div>}
      <h3 className="text-lg font-semibold">{title}</h3>
      {children && <div className="mt-1 text-muted">{children}</div>}
    </div>
  )
}

export function PageHeader({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="bg-brand-700 text-white">
      <div className="mx-auto max-w-6xl px-4 py-9">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-brand-100">{lead}</p>}
      </div>
    </div>
  )
}

export function Section({ id, title, children }: { id?: string; title?: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-32 px-4 py-8">
      {title && <h2 className="mb-4 text-2xl font-extrabold">{title}</h2>}
      {children}
    </section>
  )
}

const tones = {
  info: 'border-info text-info',
  success: 'border-success text-success',
  warning: 'border-warning text-warning',
  danger: 'border-danger text-danger',
}

export function Alert({ tone = 'info', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <div role={tone === 'danger' ? 'alert' : 'status'} className={`rounded-xl border-s-4 bg-white p-4 font-semibold ${tones[tone]}`}>{children}</div>
}

export function Badge({ tone = 'info', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-block rounded-full border bg-white px-3 text-sm font-semibold ${tones[tone]}`}>{children}</span>
}

export function Spinner({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-6">
      <span aria-hidden="true" className="size-6 animate-spin rounded-full border-4 border-brand-100 border-t-brand-700 motion-reduce:animate-none" />
      {label}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-brand-100 bg-white p-8 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  )
}
