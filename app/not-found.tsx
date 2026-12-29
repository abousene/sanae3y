import { ButtonLink } from '@/components/ui/button'
import { PageHeader, Section } from '@/components/ui/display'

export default function NotFound() {
  return (
    <>
      <PageHeader title="الصفحة غير موجودة" lead="الرابط غير صحيح أو تم نقله." />
      <Section><ButtonLink href="/">العودة للرئيسية</ButtonLink></Section>
    </>
  )
}
