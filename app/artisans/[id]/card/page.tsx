import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { QrCard } from '@/components/qr-card'
import { PageHeader, Section } from '@/components/ui/display'
import { mediaUrl } from '@/lib/media'
import { ratingText } from '@/lib/reviews'
import { webClient } from '@/lib/supabase/server'
import { getArtisan } from '@/services/artisan'

export const metadata: Metadata = { title: 'كارت QR', robots: { index: false } }

export default async function Card({ params }: { params: Promise<{ id: string }> }) {
  const a = await getArtisan(await webClient(), (await params).id)
  if (!a?.is_published) notFound()
  return (
    <>
      <PageHeader title="كارت QR" lead="اطبعه أو ابعته لزبائنك، فيفتحوا ملفك بمسحه بالكاميرا" />
      <Section>
        <QrCard
          path={`/artisans/${a.user_id}`}
          name={a.full_name}
          job={[a.profession?.name_ar, a.governorate, a.area_name].filter(Boolean).join(' — ')}
          note={[a.is_verified && '✓ موثق', a.rating_count > 0 && ratingText(a.rating_avg, a.rating_count)].filter(Boolean).join('   ')}
          avatar={a.avatar_path ? mediaUrl(a.avatar_path) : null}
        />
      </Section>
    </>
  )
}
