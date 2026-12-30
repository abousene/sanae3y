import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { startChatAction } from '@/app/actions/chat'
import { favoriteAction } from '@/app/actions/reviews'
import { Reviews } from '@/components/reviews'
import { ratingText } from '@/lib/reviews'
import { listReviews } from '@/services/reviews'
import { complaintAction } from '@/app/actions/requests'
import { ActionForm } from '@/components/action-form'
import { Select, Textarea } from '@/components/ui/field'
import { complaintReasons } from '@/lib/requests'
import { ButtonLink } from '@/components/ui/button'
import { Alert, Badge, PageHeader, Section } from '@/components/ui/display'
import { mediaUrl } from '@/lib/media'
import { priceText, weekDays } from '@/lib/profile'
import { webClient } from '@/lib/supabase/server'
import { getArtisan } from '@/services/artisan'

type Props = { params: Promise<{ id: string }> }

const load = cache(async (id: string) => getArtisan(await webClient(), id))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await load((await params).id)
  if (!a) return {}
  return { title: `${a.full_name} — ${a.profession?.name_ar ?? ''}`, robots: { index: a.is_published } }
}

export default async function ArtisanPage({ params }: Props) {
  const a = await load((await params).id)
  if (!a) notFound()
  const supabase = await webClient()
  const viewer = (await supabase.auth.getUser()).data.user?.id
  const viewerRole = viewer ? (await supabase.from('profiles').select('role').eq('id', viewer).maybeSingle()).data?.role : null
  const reviews = await listReviews(supabase, a.user_id)
  const saved = viewerRole === 'customer'
    ? Boolean((await supabase.from('favorites').select('artisan_id').eq('artisan_id', a.user_id).maybeSingle()).data)
    : false
  const place = [a.governorate, a.area_name].filter(Boolean).join('، ')

  return (
    <>
      <PageHeader title={a.full_name} lead={[a.profession?.name_ar, place].filter(Boolean).join(' — ')} />
      <Section>
        {!a.is_published && <div className="mb-4"><Alert tone="warning">معاينة: الملف غير منشور بعد.</Alert></div>}
        {a.avatar_path && <img src={mediaUrl(a.avatar_path)} alt={`صورة ${a.full_name}`} className="mb-4 size-28 rounded-full object-cover" />}
        <p className="flex flex-wrap gap-2">
          {a.is_verified && <Badge tone="success">✓ موثق</Badge>}
          <Badge>{ratingText(a.rating_avg, a.rating_count)}</Badge>
          {a.available_now && <Badge tone="success">متاح الآن</Badge>}
          {a.emergency && <Badge tone="warning">يستقبل الطوارئ</Badge>}
          {!a.accepts_requests && <Badge tone="danger">لا يستقبل طلبات حاليًا</Badge>}
          {a.experience_years !== null && <Badge>سنوات الخبرة: {a.experience_years}</Badge>}
        </p>
        {a.bio && <p className="mt-4 max-w-2xl whitespace-pre-line">{a.bio}</p>}
        {viewerRole === 'customer' && a.is_published && (
          <div className="mt-4 max-w-md">
            <ActionForm key={String(saved)} action={favoriteAction} submit={saved ? 'إزالة من المفضلة' : '♡ حفظ في المفضلة'}>
              <input type="hidden" name="artisan" value={a.user_id} />
              <input type="hidden" name="on" value={saved ? '0' : '1'} />
            </ActionForm>
          </div>
        )}
      </Section>
      {a.subcategories.length > 0 && (
        <Section title="التخصصات">
          <ul className="flex flex-wrap gap-2">{a.subcategories.map((s) => <li key={s.id}><Badge>{s.name_ar}</Badge></li>)}</ul>
        </Section>
      )}
      {(a.areas.length > 0 || a.extra_governorates.length > 0) && (
        <Section title="مناطق الخدمة">
          <ul className="flex flex-wrap gap-2">{[...a.areas, ...a.extra_governorates].map((x) => <li key={x.name_ar}><Badge>{x.name_ar}</Badge></li>)}</ul>
        </Section>
      )}
      {a.services.length > 0 && (
        <Section title="الخدمات والأسعار">
          <ul className="max-w-2xl space-y-3">
            {a.services.map((s) => (
              <li key={s.id} className="rounded-2xl border border-brand-100 bg-white p-4">
                <p className="font-semibold">{s.name}</p>
                <p>{priceText(s.price_type, s.price)}</p>
                {s.description && <p className="text-muted">{s.description}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-muted">الأسعار استرشادية، وليست بالضرورة السعر النهائي.</p>
        </Section>
      )}
      {a.portfolio.length > 0 && (
        <Section title="معرض الأعمال">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {a.portfolio.map((item) => (
              <li key={item.id}>
                <figure>
                  <img src={mediaUrl(item.image_path)} alt={item.caption ?? 'صورة عمل'} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                  {item.caption && <figcaption className="mt-1 text-sm">{item.caption}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section title="مواعيد العمل">
        <p>{a.work_days.length ? [...a.work_days].sort().map((d) => weekDays[d]).join('، ') : 'لم تُحدد الأيام'}</p>
        {a.work_from && a.work_to && <p>من <bdi dir="ltr">{a.work_from.slice(0, 5)}</bdi> إلى <bdi dir="ltr">{a.work_to.slice(0, 5)}</bdi></p>}
        {a.is_published && a.accepts_requests && <div className="mt-4"><ButtonLink href={`/requests/new?artisan=${a.user_id}`}>اطلب خدمة منه</ButtonLink></div>}
        <div className="mt-4 max-w-md">
          {!viewer && <ButtonLink variant="outline" href="/login">سجل الدخول لمراسلته</ButtonLink>}
          {viewerRole === 'customer' && a.is_published && (
            <ActionForm action={startChatAction} submit="مراسلة داخل الموقع"><input type="hidden" name="user" value={a.user_id} /></ActionForm>
          )}
        </div>
      </Section>
      <Reviews reviews={reviews} artisan={a.user_id} viewer={viewer} />
      {a.is_published && viewer && viewer !== a.user_id && (
        <Section>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold text-danger">الإبلاغ عن هذا الملف</summary>
            <ActionForm action={complaintAction} submit="إرسال البلاغ">
              <input type="hidden" name="target" value={a.user_id} />
              <Select label="السبب" name="reason">
                {Object.entries(complaintReasons).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
              </Select>
              <Textarea label="التفاصيل" name="details" minLength={10} maxLength={1000} required />
            </ActionForm>
          </details>
        </Section>
      )}
    </>
  )
}
