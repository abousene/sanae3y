import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PageHeader, Section } from '@/components/ui/display'
import { webClient } from '@/lib/supabase/server'
import { RegisterForm } from './register-form'

export const metadata: Metadata = { title: 'حساب جديد', robots: { index: false } }

export default async function Register() {
  const { data: { user } } = await (await webClient()).auth.getUser()
  if (user) redirect('/account')
  return (
    <>
      <PageHeader title="حساب جديد" />
      <Section><RegisterForm /></Section>
    </>
  )
}
