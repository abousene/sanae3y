import type { Metadata } from 'next'
import { ProfessionGrid } from '@/components/profession-grid'
import { PageHeader, Section } from '@/components/ui/display'
import { professions } from '@/lib/professions'

export const metadata: Metadata = { title: 'تصنيفات المهن' }

export default function Categories() {
  return (
    <>
      <PageHeader title="تصنيفات المهن" />
      <Section><ProfessionGrid items={professions} /></Section>
    </>
  )
}
