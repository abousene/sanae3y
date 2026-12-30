import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { favoriteAction } from '@/app/actions/reviews'
import { ActionForm } from '@/components/action-form'
import { ArtisanCard } from '@/components/artisan-card'
import { ButtonLink } from '@/components/ui/button'
import { Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { ratingText } from '@/lib/reviews'
import { webClient } from '@/lib/supabase/server'
import { listFavorites } from '@/services/reviews'

export const metadata: Metadata = { title: 'المفضلة', robots: { index: false } }

export default async function Favorites() {
  const supabase = await webClient()
  if (!(await supabase.auth.getUser()).data.user) redirect('/login')
  const list = await listFavorites(supabase)

  return (
    <>
      <PageHeader title="المفضلة" />
      <Section>
        {list.length === 0 ? (
          <EmptyState title="لم تحفظ أي صنايعي بعد"><ButtonLink href="/search">ابحث عن صنايعي</ButtonLink></EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {list.map((a) => (
              <li key={a.user_id} className="space-y-2">
                <ArtisanCard id={a.user_id} name={a.name} avatar={a.avatar_path} icon={a.icon} available={a.available_now}
                  place={[a.profession, a.area_name].filter(Boolean).join('، ')}>
                  <span className="block">{ratingText(a.rating_avg, a.rating_count)}</span>
                  {a.is_verified && <Badge tone="success">✓ موثق</Badge>}
                </ArtisanCard>
                <ActionForm action={favoriteAction} submit="إزالة من المفضلة">
                  <input type="hidden" name="artisan" value={a.user_id} />
                  <input type="hidden" name="on" value="0" />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
