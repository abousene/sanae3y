import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Mfa } from '@/components/mfa'
import { PageHeader, Section } from '@/components/ui/display'
import { webClient } from '@/lib/supabase/server'
import { myAdmin } from '@/services/admin'

export const metadata: Metadata = { title: 'المصادقة الثنائية', robots: { index: false } }

export default async function MfaPage() {
  const client = await webClient()
  if (!(await client.auth.getUser()).data.user) redirect('/login')
  if (!(await myAdmin(client))) notFound()
  const { data } = await client.auth.mfa.listFactors()
  return (
    <>
      <PageHeader title="المصادقة الثنائية" lead="لوحة الإدارة" />
      <Section><Mfa factorId={data?.totp[0]?.id} /></Section>
    </>
  )
}
