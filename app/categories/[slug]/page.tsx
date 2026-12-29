import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ButtonLink } from '@/components/ui/button'
import { Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { mediaUrl } from '@/lib/media'
import { findProfession } from '@/lib/professions'
import { webClient } from '@/lib/supabase/server'
import { listByProfession } from '@/services/artisan'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = findProfession((await params).slug)
  return p ? { title: p.name, description: p.description } : {}
}

export default async function ProfessionPage({ params }: Props) {
  const p = findProfession((await params).slug)
  if (!p) notFound()
  const supabase = await webClient()
  const profession = await supabase.from('professions').select('id').eq('slug', p.slug).single()
  if (profession.error) throw new Error('تعذّر تحميل المهنة')
  const [subcategories, artisans] = await Promise.all([
    supabase.from('profession_subcategories').select('id, name_ar').eq('profession_id', profession.data.id).order('sort_order'),
    listByProfession(supabase, profession.data.id),
  ])
  if (subcategories.error) throw new Error('تعذّر تحميل التخصصات')

  return (
    <>
      <PageHeader title={p.name} lead={p.description} />
      <Section>
        {subcategories.data.length > 0 && (
          <ul aria-label="التخصصات" className="mb-6 flex flex-wrap gap-2">{subcategories.data.map((s) => <li key={s.id}><Badge>{s.name_ar}</Badge></li>)}</ul>
        )}
        {artisans.length === 0 ? (
          <EmptyState title="لا يوجد صنايعية في هذه المهنة بعد" />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {artisans.map((a) => (
              <li key={a.user_id}>
                <Link href={`/artisans/${a.user_id}`} className="flex h-full items-center gap-3 rounded-2xl border border-brand-100 bg-white p-4 hover:shadow-md">
                  {a.avatar_path
                    ? <img src={mediaUrl(a.avatar_path)} alt="" loading="lazy" className="size-16 shrink-0 rounded-full object-cover" />
                    : <span aria-hidden="true" className="text-4xl">{p.icon}</span>}
                  <span>
                    <span className="block text-lg font-semibold">{a.full_name}</span>
                    <span className="block text-muted">{[a.governorate, a.area_name].filter(Boolean).join('، ')}</span>
                    {a.available_now && <Badge tone="success">متاح الآن</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4"><ButtonLink href={`/search?profession=${p.slug}`}>ابحث حسب المحافظة</ButtonLink></div>
      </Section>
    </>
  )
}
