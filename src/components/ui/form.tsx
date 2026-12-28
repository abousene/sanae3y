import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'

const control = 'mt-1 block min-h-12 w-full rounded-xl border border-brand-100 bg-white px-3'

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <input className={control} {...props} />
    </label>
  )
}

export const selectClass = control

/** نموذج يمنع الإرسال المكرر ويعرض رسالة الخطأ. ترجع onSubmit نص الخطأ إن وجد. */
export function Form({ submit, onSubmit, children }: { submit: string; onSubmit: (data: FormData) => Promise<string | void>; children: ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      setError((await onSubmit(data)) ?? '')
    } catch {
      setError('تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handle} className="max-w-md space-y-4">
      {children}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 font-semibold text-red-800">{error}</p>}
      <button type="submit" disabled={busy} className="min-h-12 w-full rounded-xl bg-brand-700 font-semibold text-white hover:bg-brand-900 disabled:opacity-60">
        {busy ? 'لحظة…' : submit}
      </button>
    </form>
  )
}
