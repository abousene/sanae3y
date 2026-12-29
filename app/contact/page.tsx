import type { Metadata } from 'next'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'

export const metadata: Metadata = { title: 'اتصل بنا' }

export default function Contact() {
  return (
    <>
      <PageHeader title="اتصل بنا" />
      <Section><EmptyState title="قنوات التواصل لم تُحدَّد بعد">ستُضاف قبل الإطلاق.</EmptyState></Section>
    </>
  )
}
