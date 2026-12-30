import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { RequestForm } from '@/components/request-form'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { professions } from '@/lib/professions'
import { cairoDate } from '@/lib/requests'
import { webClient } from '@/lib/supabase/server'
import { getArtisan } from '@/services/artisan'
import { getMe } from '@/services/auth'
import { listAreas } from '@/services/search'

export const metadata: Metadata = { title: 'طلب خدمة', robots: { index: false } }

export default async function NewRequest({ searchParams }: { searchParams: Promise<{ artisan?: string }> }) {
  const supabase = await webClient()
  const me = await getMe(supabase)
  if (!me) redirect('/login')
  const wanted = (await searchParams).artisan
  const [{ governorates, areas }, subcategories, artisan] = await Promise.all([
    listAreas(supabase),
    supabase.from('profession_subcategories').select('id, name_ar, professions(slug)').order('sort_order').limit(1000),
    wanted ? getArtisan(supabase, wanted) : null,
  ])
  if (subcategories.error) throw new Error('تعذّر تحميل التخصصات')
  const target = artisan?.is_published && artisan.profession ? { id: artisan.user_id as string, profession: artisan.profession.slug as string } : undefined

  return (
    <>
      <PageHeader title="طلب خدمة" lead={target ? `طلب موجه إلى ${artisan!.full_name}` : 'يراه الصنايعية المناسبون لمهنتك ومحافظتك'} />
      <Section>
        {me.role !== 'customer' ? (
          <Alert tone="warning">طلبات الخدمة لحسابات العملاء فقط.</Alert>
        ) : (
          <RequestForm
            today={cairoDate()}
            target={target}
            professions={professions.map(({ slug, name }) => ({ slug, name }))}
            governorates={governorates}
            areas={areas}
            subcategories={subcategories.data.map((s) => ({ id: s.id, name_ar: s.name_ar, profession: (s.professions as unknown as { slug: string }).slug }))}
            home={governorates.find((g) => g.id === me.governorate_id)?.slug ?? ''}
          />
        )}
      </Section>
    </>
  )
}
