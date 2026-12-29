import type { Metadata } from 'next'
import { PageHeader, Section } from '@/components/ui/display'

export const metadata: Metadata = { title: 'من نحن' }

export default function About() {
  return (
    <>
      <PageHeader title="من نحن" />
      <Section><p className="max-w-2xl text-lg">صنايعي مشروع مصري لتسهيل الوصول إلى صنايعي مناسب، ومنح الصنايعي الفرد فرصة لعرض خبرته وبناء سمعته.</p></Section>
    </>
  )
}
