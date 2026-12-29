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

export function Button({ variant, className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />
}

export function ButtonLink({ variant, className = '', ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${buttonClass(variant)} ${className}`} {...props} />
}
