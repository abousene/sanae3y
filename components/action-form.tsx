'use client'

import { startTransition, useActionState, type ReactNode } from 'react'
import type { State } from '@/app/actions/auth'
import { Button } from './ui/button'
import { Alert } from './ui/display'

export function ActionForm({ action, submit, children }: { action: (state: State, data: FormData) => Promise<State>; submit: string; children?: ReactNode }) {
  const [state, formAction, pending] = useActionState(action, {})
  return (
    <form
      action={formAction}
      // يمنع React من تفريغ الحقول بعد ظهور خطأ
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        startTransition(() => formAction(data))
      }}
      className="max-w-md space-y-4"
    >
      {children}
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.ok}</Alert>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'لحظة…' : submit}</Button>
    </form>
  )
}
