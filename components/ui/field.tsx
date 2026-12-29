import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

const control = 'mt-1 block min-h-12 w-full rounded-xl border border-slate-400 bg-white px-3 text-ink disabled:bg-slate-100 disabled:text-slate-600'

export function Input({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <input className={control} {...props} />
    </label>
  )
}

export function Select({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) {
  return (
    <label className="block font-semibold">
      {label}
      <select className={control} {...props}>{children}</select>
    </label>
  )
}
