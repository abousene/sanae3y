'use client'

import { useActionState } from 'react'
import { enrollAction, verifyMfaAction } from '@/app/actions/admin'
import { ActionForm } from './action-form'
import { Button } from './ui/button'
import { Alert } from './ui/display'
import { Input } from './ui/field'

const CodeForm = ({ factorId }: { factorId: string }) => (
  <ActionForm action={verifyMfaAction} submit="تأكيد الرمز">
    <input type="hidden" name="factor" value={factorId} />
    <Input label="رمز من تطبيق المصادقة" name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={7} required />
  </ActionForm>
)

export function Mfa({ factorId }: { factorId?: string }) {
  const [state, enroll, pending] = useActionState(enrollAction, {})
  if (factorId) return <CodeForm factorId={factorId} />
  if (!state.factorId) {
    return (
      <form action={enroll} className="max-w-md space-y-4">
        <p>لحماية لوحة الإدارة تحتاج تطبيق مصادقة على هاتفك (مثل Google Authenticator).</p>
        {state.error && <Alert tone="danger">{state.error}</Alert>}
        <Button type="submit" disabled={pending} className="w-full">{pending ? 'لحظة…' : 'ابدأ الإعداد'}</Button>
      </form>
    )
  }
  return (
    <div className="max-w-md space-y-4">
      <p>1. أضف الحساب في تطبيق المصادقة: اضغط الزر من نفس الهاتف، أو انسخ المفتاح وأضفه يدويًا.</p>
      <a href={state.uri} className="block font-semibold text-brand-700 underline">فتح تطبيق المصادقة</a>
      <p>المفتاح: <code dir="ltr" data-testid="secret" className="block select-all break-all rounded-xl bg-white p-3">{state.secret}</code></p>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">عرض رمز QR (لجهاز آخر)</summary>
        <img src={state.qr} alt="رمز QR للمصادقة" className="size-52 bg-white" />
      </details>
      <p>2. اكتب الرمز الظاهر في التطبيق.</p>
      <CodeForm factorId={state.factorId} />
    </div>
  )
}
