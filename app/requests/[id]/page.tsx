import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { acceptAction, cancelAction, publishAction, quoteAction, rejectAction, visibilityAction, voiceAction, withdrawAction } from '@/app/actions/requests'
import { startChatAction } from '@/app/actions/chat'
import { ReviewForm } from '@/components/reviews'
import { myReview } from '@/services/reviews'
import { Execution } from '@/components/execution'
import { ActionForm } from '@/components/action-form'
import { VoiceRecorder } from '@/components/voice-recorder'
import { PhotoForm } from '@/components/photo-form'
import { Alert, Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { Input, Textarea } from '@/components/ui/field'
import { cairoDate, eventNames, quoteStatuses, statusNames, times, urgencies } from '@/lib/requests'
import { webClient } from '@/lib/supabase/server'
import { getRequest } from '@/services/requests'

export const metadata: Metadata = { title: 'تفاصيل الطلب', robots: { index: false } }

type Quote = NonNullable<Awaited<ReturnType<typeof getRequest>>>['quotations'][number]

const card = 'rounded-2xl border border-brand-100 bg-white p-4'

function QuoteDetails({ q }: { q: Quote }) {
  return (
    <>
      <p className="text-2xl font-extrabold">{q.price} ج.م</p>
      <p>مدة التنفيذ (أيام): {q.duration_days}</p>
      {q.start_date && <p>يبدأ: <bdi dir="ltr">{q.start_date}</bdi></p>}
      <p>صالح حتى: <bdi dir="ltr">{q.valid_until}</bdi></p>
      <p className="whitespace-pre-line">{q.work_description}</p>
      {q.materials && <p><b>الخامات:</b> {q.materials}</p>}
      {q.notes && <p className="text-muted">{q.notes}</p>}
      <Badge tone={q.status === 'accepted' ? 'success' : q.status === 'pending' ? 'info' : 'danger'}>{quoteStatuses[q.status]}</Badge>
    </>
  )
}

export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ voice?: string }> }) {
  const supabase = await webClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const r = await getRequest(supabase, (await params).id)
  if (!r) notFound()
  const owner = r.customer_id === user.id
  const open = r.status === 'published' || r.status === 'offers'
  const voiceFailed = (await searchParams).voice === 'failed' && !r.voice
  const alerted = owner && open && r.urgency === 'emergency' && !r.target_artisan_id
    ? ((await supabase.rpc('alerted_count', { p_id: r.id })).data as number | null) : null
  const shown = owner && !r.target_artisan_id
    ? (await supabase.from('service_requests').select('is_public, public_blocked').eq('id', r.id).single()).data : null
  const mine = owner ? undefined : r.quotations.find((q) => q.artisan_id === user.id)

  return (
    <>
      <PageHeader title={r.title} lead={`طلب رقم ${r.number} — ${statusNames[r.status]}`} />
      {alerted !== null && (
        <Section>
          <Alert tone={alerted ? 'success' : 'warning'}>
            {alerted ? `وصل تنبيه الطوارئ إلى ${alerted} من الصنايعية. انتظر عروضهم هنا.` : 'لا يوجد صنايعي متاح لهذه المهنة في محافظتك حاليًا.'}
          </Alert>
        </Section>
      )}
      <Section title="تفاصيل الطلب">
        <p className="mb-2 flex flex-wrap gap-2">
          <Badge>{r.profession}</Badge>
          {r.subcategory && <Badge>{r.subcategory}</Badge>}
          {r.urgency !== 'normal' && <Badge tone="warning">{urgencies[r.urgency]}</Badge>}
          {r.target_artisan_id && <Badge>طلب موجه لصنايعي محدد</Badge>}
        </p>
        <p className="max-w-2xl whitespace-pre-line">{r.description}</p>
        {r.voice && <audio controls preload="none" src={r.voice} className="mt-3 w-full max-w-md" aria-label="رسالة صوتية من العميل" />}
        {voiceFailed && <div className="mt-3 max-w-md"><Alert tone="warning">أُرسل الطلب، لكن التسجيل لم يُرفع. أعد تسجيله هنا.</Alert></div>}
        {owner && !r.voice && (open || r.status === 'draft') && (
          <div className="mt-4">
            <ActionForm action={voiceAction} submit="إرسال التسجيل">
              <input type="hidden" name="request" value={r.id} />
              <VoiceRecorder label="أضف رسالة صوتية" />
            </ActionForm>
          </div>
        )}
        <p className="mt-2">المكان: {r.place}</p>
        {r.address && <p>العنوان: {r.address}</p>}
        <p>الموعد: {r.preferred_date ? <bdi dir="ltr">{r.preferred_date}</bdi> : 'غير محدد'} — {times[r.preferred_time]}</p>
        {r.budget !== null && <p>الميزانية التقديرية: {Number(r.budget)} ج.م</p>}
        {r.cancel_reason && <p>سبب الإلغاء: {r.cancel_reason}</p>}
        {r.photos.length > 0 && (
          <ul className="mt-4 grid max-w-xl grid-cols-2 gap-3">
            {r.photos.map((url, i) => <li key={url}><img src={url} alt={`صورة الطلب ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" /></li>)}
          </ul>
        )}
        {owner && (open || r.status === 'draft') && r.photos.length < 4 && (
          <div className="mt-4"><PhotoForm kind="request" request={r.id} label="أضف صورة توضيحية (حتى 4)" submit="رفع صورة الطلب" /></div>
        )}
      </Section>

      {shown && !shown.public_blocked && (open || r.status === 'draft') && (
        <Section>
          <div className="max-w-md space-y-2">
            <p className="text-sm text-muted">{shown.is_public ? 'الطلب ظاهر للجميع في الصفحة الرئيسية، دون رقمك أو عنوانك أو الصور.' : 'الطلب غير ظاهر في الصفحة الرئيسية.'}</p>
            <ActionForm key={String(shown.is_public)} action={visibilityAction} submit={shown.is_public ? 'إخفاء من الصفحة الرئيسية' : 'عرض في الصفحة الرئيسية'}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="show" value={shown.is_public ? '0' : '1'} />
            </ActionForm>
          </div>
        </Section>
      )}

      {r.contact && (
        <Section title={owner ? 'الصنايعي المختار' : 'بيانات العميل'}>
          <div className={`${card} max-w-md`}>
            <p className="font-semibold">{r.contact.full_name}</p>
            {r.contact.phone && (
              <p className="mt-2 flex gap-4 font-semibold text-brand-700">
                <a className="underline" href={`tel:${r.contact.phone}`}>اتصال <bdi dir="ltr">{r.contact.phone}</bdi></a>
                <a className="underline" href={`https://wa.me/2${r.contact.phone}`} rel="noreferrer">واتساب</a>
              </p>
            )}
          </div>
        </Section>
      )}

      {owner && (
        <>
          {r.status === 'draft' && (
            <Section>
              <ActionForm action={publishAction} submit="نشر الطلب"><input type="hidden" name="id" value={r.id} /></ActionForm>
            </Section>
          )}
          <Section title={`العروض (${r.quotations.length})`}>
            {r.quotations.length === 0 ? <EmptyState title="لم تصل عروض بعد" /> : (
              <ul className="grid gap-4 md:grid-cols-2">
                {r.quotations.map((q) => (
                  <li key={q.id} className={`${card} space-y-2`}>
                    <h3 className="text-lg font-semibold"><Link className="underline" href={`/artisans/${q.artisan_id}`}>{q.name}</Link></h3>
                    {q.experience !== null && <p className="text-muted">سنوات الخبرة: {q.experience}</p>}
                    <QuoteDetails q={q} />
                    <ActionForm action={startChatAction} submit="مراسلة">
                      <input type="hidden" name="user" value={q.artisan_id} />
                      <input type="hidden" name="request" value={r.id} />
                    </ActionForm>
                    {r.status === 'offers' && q.status === 'pending' && (
                      <>
                        <p className="text-sm text-muted">عند القبول يظهر رقمك وعنوانك لهذا الصنايعي، ورقمه لك.</p>
                        <ActionForm action={acceptAction} submit="قبول العرض">
                          <input type="hidden" name="id" value={q.id} />
                          <input type="hidden" name="seen" value={q.updated_at} />
                        </ActionForm>
                        <ActionForm action={rejectAction} submit="رفض العرض"><input type="hidden" name="id" value={q.id} /></ActionForm>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}

      <Execution r={r} uid={user.id} />

      {owner && r.status === 'closed' && r.booking && <ReviewForm request={r.id} review={await myReview(supabase, r.id)} />}

      {!owner && (
        <Section title="عرضي">
          {(mine?.status === 'pending' || mine?.status === 'accepted') && (
            <div className="mb-4 max-w-md">
              <ActionForm action={startChatAction} submit="مراسلة العميل">
                <input type="hidden" name="user" value={r.customer_id} />
                <input type="hidden" name="request" value={r.id} />
              </ActionForm>
            </div>
          )}
          {mine && <div className={`${card} mb-4 max-w-md space-y-2`}><QuoteDetails q={mine} /></div>}
          {open && mine?.status !== 'rejected' ? (
            <>
              <ActionForm action={quoteAction} submit={mine ? 'تحديث العرض' : 'إرسال العرض'}>
                <input type="hidden" name="request" value={r.id} />
                <Input label="السعر بالجنيه" name="price" type="number" min="1" step="0.01" inputMode="decimal" defaultValue={mine?.price} required />
                <Textarea label="وصف العمل وما يشمله" name="work_description" minLength={10} maxLength={1500} defaultValue={mine?.work_description} required />
                <Input label="الخامات (اختياري)" name="materials" maxLength={500} defaultValue={mine?.materials ?? ''} />
                <Input label="مدة التنفيذ بالأيام" name="duration_days" type="number" min="1" max="365" inputMode="numeric" defaultValue={mine?.duration_days ?? 1} required />
                <Input label="موعد البدء (اختياري)" name="start_date" type="date" min={cairoDate()} defaultValue={mine?.start_date ?? ''} />
                <Input label="العرض صالح حتى" name="valid_until" type="date" min={cairoDate()} defaultValue={mine?.valid_until ?? cairoDate(7)} required />
                <Input label="ملاحظات (اختياري)" name="notes" maxLength={500} defaultValue={mine?.notes ?? ''} />
              </ActionForm>
              {mine?.status === 'pending' && (
                <div className="mt-4">
                  <ActionForm action={withdrawAction} submit="سحب العرض"><input type="hidden" name="id" value={mine.id} /></ActionForm>
                </div>
              )}
            </>
          ) : !mine && <Alert>لم يعد الطلب يستقبل عروضًا.</Alert>}
        </Section>
      )}

      {r.events.length > 0 && (
        <Section title="سجل الطلب">
          <ul className="space-y-1">
            {r.events.map((e) => (
              <li key={e.id}>{eventNames[e.type] ?? e.type} — <span className="text-muted">{new Date(e.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })}</span></li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
