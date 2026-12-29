import type { Metadata } from 'next'
import { SearchForm } from '@/components/search-form'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'
import { parseSearch } from '@/lib/search'

export const metadata: Metadata = { title: 'البحث عن صنايعي' }

export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { profession, governorate } = parseSearch(await searchParams)
  return (
    <>
      <PageHeader title="البحث عن صنايعي" />
      <Section>
        <SearchForm profession={profession?.slug} governorate={governorate?.slug} />
      </Section>
      <Section title="النتائج">
        <p className="mb-3 font-semibold">{profession?.name ?? 'كل المهن'} — {governorate?.name ?? 'كل المحافظات'}</p>
        <EmptyState title="لا يوجد صنايعية مسجلون بعد">ستظهر النتائج الحقيقية بعد فتح التسجيل.</EmptyState>
      </Section>
    </>
  )
}
