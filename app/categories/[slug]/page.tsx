import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'
import { findProfession, professions } from '@/lib/professions'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => professions.map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = findProfession((await params).slug)
  return p ? { title: p.name, description: p.description } : {}
}

export default async function ProfessionPage({ params }: Props) {
  const p = findProfession((await params).slug)
  if (!p) notFound()
  return (
    <>
      <PageHeader title={p.name} lead={p.description} />
      <Section>
        <EmptyState title="لا يوجد صنايعية في هذه المهنة بعد">التخصصات الفرعية تُضاف في المرحلة 3.</EmptyState>
        <div className="mt-4"><ButtonLink href={`/search?profession=${p.slug}`}>ابحث حسب المحافظة</ButtonLink></div>
      </Section>
    </>
  )
}
