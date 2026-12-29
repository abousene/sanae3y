import type { Metadata } from 'next'
import { ButtonLink } from '@/components/ui/button'
import { Alert, PageHeader, Section } from '@/components/ui/display'

export const metadata: Metadata = { title: 'تسجيل الدخول', robots: { index: false } }

export default function Login() {
  return (
    <>
      <PageHeader title="تسجيل الدخول" />
      <Section>
        <Alert>الحسابات تُفعَّل في المرحلة الثانية. لا نجمع أي بيانات الآن.</Alert>
        <div className="mt-4"><ButtonLink href="/">العودة للرئيسية</ButtonLink></div>
      </Section>
    </>
  )
}
