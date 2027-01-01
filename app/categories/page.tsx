import type { Metadata } from 'next'
import { ProfessionGroup } from '@/components/profession-grid'
import { PageHeader, Section } from '@/components/ui/display'
import { professionGroups } from '@/lib/professions'

export const metadata: Metadata = { title: 'تصنيفات المهن' }

export default function Categories() {
  return (
    <>
      <PageHeader title="تصنيفات المهن" />
      <Section>
        <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
          {professionGroups.map((g) => <ProfessionGroup key={g.id} group={g} />)}
        </div>
      </Section>
    </>
  )
}
