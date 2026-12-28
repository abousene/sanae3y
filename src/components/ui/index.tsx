import type { ReactNode } from 'react'
import { Link } from '../../lib/router'

const variants = {
  primary: 'bg-brand-700 text-white hover:bg-brand-900',
  accent: 'bg-accent-400 text-ink hover:bg-accent-500',
  light: 'border-2 border-white text-white hover:bg-white/10',
}

export function ButtonLink({ to, variant = 'primary', children }: { to: string; variant?: keyof typeof variants; children: ReactNode }) {
  return (
    <Link to={to} className={`inline-flex min-h-12 items-center justify-center rounded-xl px-6 font-semibold transition-colors ${variants[variant]}`}>
      {children}
    </Link>
  )
}

export function Card({ title, icon, children }: { title: string; icon?: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-brand-100 bg-white p-5">
      {icon && <div aria-hidden="true" className="mb-2 text-3xl">{icon}</div>}
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="mt-1 text-muted">{children}</div>
    </div>
  )
}

export function PageHeader({ title, lead }: { title: string; lead?: string }) {
  return (
    <header className="bg-brand-700 text-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-brand-100">{lead}</p>}
      </div>
    </header>
  )
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      {title && <h2 className="mb-5 text-2xl font-extrabold">{title}</h2>}
      {children}
    </section>
  )
}
