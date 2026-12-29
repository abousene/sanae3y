import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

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

export function Textarea({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <textarea className={`${control} py-2`} rows={4} {...props} />
    </label>
  )
}

export function Checkbox({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" className="size-5 shrink-0 accent-brand-700" {...props} />
      {label}
    </label>
  )
}
