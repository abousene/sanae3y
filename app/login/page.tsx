import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { loginAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { PageHeader, Section } from '@/components/ui/display'
import { Input } from '@/components/ui/field'
import { webClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'تسجيل الدخول', robots: { index: false } }

export default async function Login() {
  const { data: { user } } = await (await webClient()).auth.getUser()
  if (user) redirect('/account')
  return (
    <>
      <PageHeader title="تسجيل الدخول" />
      <Section>
        <ActionForm action={loginAction} submit="دخول">
          <Input label="رقم الموبايل أو البريد" name="identifier" autoComplete="username" dir="ltr" required />
          <Input label="كلمة المرور" name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
        <p className="mt-4 flex flex-wrap gap-4 font-semibold text-brand-700">
          <Link href="/forgot-password" className="underline">نسيت كلمة المرور؟</Link>
          <Link href="/register" className="underline">إنشاء حساب جديد</Link>
        </p>
      </Section>
    </>
  )
}
