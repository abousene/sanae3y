import type { Metadata } from 'next'
import { ButtonLink } from '@/components/ui/button'
import { Alert, PageHeader, Section } from '@/components/ui/display'

export const metadata: Metadata = { title: 'حساب جديد', robots: { index: false } }

export default function Register() {
  return (
    <>
      <PageHeader title="حساب جديد" />
      <Section>
        <Alert>الحسابات تُفعَّل في المرحلة الثانية. لا نجمع أي بيانات الآن.</Alert>
        <div className="mt-4"><ButtonLink href="/">العودة للرئيسية</ButtonLink></div>
      </Section>
    </>
  )
}
