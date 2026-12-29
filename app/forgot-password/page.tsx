import type { Metadata } from 'next'
import { Alert, PageHeader, Section } from '@/components/ui/display'

export const metadata: Metadata = { title: 'استعادة الحساب', robots: { index: false } }

export default function ForgotPassword() {
  return (
    <>
      <PageHeader title="استعادة الحساب" />
      <Section>
        <Alert tone="warning">استعادة كلمة المرور غير متاحة بعد. لا نرسل رسائل SMS، وقناة الدعم ستُعلن قبل الإطلاق.</Alert>
      </Section>
    </>
  )
}
