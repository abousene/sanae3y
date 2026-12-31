import type { Metadata } from 'next'
import { ArtisanCard } from '@/components/artisan-card'
import { SearchFilters } from '@/components/search-filters'
import { ButtonLink } from '@/components/ui/button'
import { Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { professions } from '@/lib/professions'
import { ratingText } from '@/lib/reviews'
import { parseSearch } from '@/lib/search'
import { webClient } from '@/lib/supabase/server'
import { listAreas, PAGE_SIZE, searchArtisans } from '@/services/search'

export const metadata: Metadata = { title: 'البحث عن صنايعي' }

type Params = Record<string, string | string[] | undefined>

export default async function Search({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const filters = parseSearch(params)
  const supabase = await webClient()
  const [{ governorates, areas }, subcategories, results] = await Promise.all([
    listAreas(supabase),
    supabase.from('profession_subcategories').select('id, name_ar, professions(slug)').order('sort_order').limit(1000),
    searchArtisans(supabase, filters),
  ])
  if (subcategories.error) throw new Error('تعذّر تحميل التخصصات')
  const total = Number(results[0]?.total ?? 0)

  const link = (page: number) => {
    const query = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])))
    query.set('page', String(page))
    return `/search?${query}`
  }

  return (
    <>
      <PageHeader title="البحث عن صنايعي" />
      <Section>
        <SearchFilters
          key={JSON.stringify(filters)}
          filters={filters}
          professions={professions.map(({ slug, name }) => ({ slug, name }))}
          governorates={governorates}
          areas={areas}
          subcategories={subcategories.data.map((s) => ({ id: s.id, name_ar: s.name_ar, profession: (s.professions as unknown as { slug: string }).slug }))}
        />
      </Section>
      <Section title="النتائج">
        <p className="mb-3 font-semibold">{filters.profession?.name ?? 'كل المهن'} — {filters.governorate?.name ?? 'كل المحافظات'}{total > 0 && ` — العدد: ${total}`}</p>
        {results.length === 0 ? (
          <EmptyState title="لا توجد نتائج مطابقة">جرّب توسيع البحث أو إزالة بعض الفلاتر.</EmptyState>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {results.map((r) => (
              <li key={r.user_id}>
                <ArtisanCard id={r.user_id} name={r.full_name} avatar={r.avatar_path} icon={r.icon} available={r.available_now}
                  place={[r.profession, r.governorate, r.area_name].filter(Boolean).join('، ')}>
                  {r.is_featured && <Badge tone="warning">إعلان</Badge>}
                  <span className="block">{ratingText(r.rating_avg, r.rating_count)}</span>
                  {r.is_verified && <Badge tone="success">✓ موثق</Badge>}
                  {r.experience_years !== null && <span className="block">سنوات الخبرة: {r.experience_years}</span>}
                  {r.min_price !== null && <span className="block">الأسعار تبدأ من {Number(r.min_price)} ج.م</span>}
                  {r.distance_km !== null && <span className="block">على بعد نحو {r.distance_km} كم</span>}
                  {r.in_radius === false && <Badge tone="warning">خارج نطاق خدمته</Badge>}
                </ArtisanCard>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-3">
          {filters.page > 1 && <ButtonLink href={link(filters.page - 1)} variant="outline">السابق</ButtonLink>}
          {filters.page * PAGE_SIZE < total && <ButtonLink href={link(filters.page + 1)} variant="outline">التالي</ButtonLink>}
        </div>
        <p className="mt-6 text-sm text-muted">
          أسماء المدن من <a className="underline" href="https://www.geonames.org/" rel="noreferrer">GeoNames</a> برخصة <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">CC BY 4.0</a> مع تعديلات.
        </p>
      </Section>
    </>
  )
}
