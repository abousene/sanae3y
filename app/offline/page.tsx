import type { Metadata } from 'next'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'

export const metadata: Metadata = { title: 'بدون اتصال', robots: { index: false } }

export default function Offline() {
  return (
    <>
      <PageHeader title="أنت غير متصل" />
      <Section><EmptyState title="تحقق من الإنترنت ثم أعد المحاولة" /></Section>
    </>
  )
}
