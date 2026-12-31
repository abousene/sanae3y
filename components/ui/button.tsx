import Link from 'next/link'
import type { ButtonHTMLAttributes, ComponentProps } from 'react'

const variants = {
  primary: 'bg-brand-700 text-white hover:bg-brand-900',
  accent: 'bg-accent-400 text-ink hover:bg-accent-500',
  outline: 'border-2 border-brand-700 text-brand-700 hover:bg-brand-50',
  light: 'border-2 border-white text-white hover:bg-white/10',
}

type Variant = keyof typeof variants

export const buttonClass = (variant: Variant = 'primary') =>
  `inline-flex min-h-12 items-center justify-center rounded-xl px-6 font-semibold transition-colors disabled:opacity-60 ${variants[variant]}`

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }

export function Button({ variant, busy, className = '', type = 'button', disabled, children, ...props }: ButtonProps) {
  return (
    <button type={type} className={`${buttonClass(variant)} gap-2 ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy && <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
      {children}
    </button>
  )
}

export function ButtonLink({ variant, className = '', ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${buttonClass(variant)} ${className}`} {...props} />
}
