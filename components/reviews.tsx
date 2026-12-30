import { replyAction, reportAction, reviewAction } from '@/app/actions/reviews'
import { cairoTime } from '@/lib/chat'
import { criteria, reportReasons, scores } from '@/lib/reviews'
import type { OwnReview, Review } from '@/services/reviews'
import { ActionForm } from './action-form'
import { Alert, EmptyState, Section } from './ui/display'
import { Select, Textarea } from './ui/field'

const card = 'rounded-2xl border border-brand-100 bg-white p-4'

export function Reviews({ reviews, artisan, viewer }: { reviews: Review[]; artisan: string; viewer?: string }) {
  return (
    <Section title="التقييمات والتعليقات">
      {reviews.length === 0 ? <EmptyState title="لا تقييمات بعد">تظهر هنا تقييمات العملاء بعد إتمام الخدمة.</EmptyState> : (
        <ul className="max-w-2xl space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className={`${card} space-y-2`}>
              <p className="font-semibold">{r.first_name} — <span aria-label={`${r.stars} من 5`}>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</span></p>
              <p className="text-sm text-muted">
                جودة العمل {r.quality} · الموعد {r.punctuality} · التعامل {r.behavior} · السعر {r.value} — {cairoTime(r.created_at)}
              </p>
              {r.comment && <p className="whitespace-pre-line">{r.comment}</p>}
              {r.reply && <p className="rounded-xl bg-brand-50 p-3"><b>رد الصنايعي:</b> {r.reply}</p>}
              {viewer === artisan && !r.reply && (
                <ActionForm action={replyAction} submit="إرسال الرد">
                  <input type="hidden" name="id" value={r.id} />
                  <Textarea label="ردك (مرة واحدة، ويظهر للجميع)" name="reply" rows={2} minLength={2} maxLength={500} required />
                </ActionForm>
              )}
              {viewer && (
                <details>
                  <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-danger">إبلاغ عن هذا التقييم</summary>
                  <ActionForm action={reportAction} submit="إرسال البلاغ عن التقييم">
                    <input type="hidden" name="id" value={r.id} />
                    <Select label="سبب البلاغ" name="reason">
                      {Object.entries(reportReasons).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
                    </Select>
                  </ActionForm>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/** يظهر لصاحب الطلب بعد تأكيد الاستلام. */
export function ReviewForm({ request, review }: { request: string; review: OwnReview | null }) {
  const locked = review && (review.reply !== null || review.status !== 'published' || Date.now() - Date.parse(review.created_at) > 7 * 86400_000)
  return (
    <Section title="تقييمك">
      <div className="max-w-md space-y-3">
        {review?.status === 'hidden' && <Alert tone="warning">أُخفي هذا التقييم بعد مراجعة الإدارة.</Alert>}
        {locked ? (
          <div className={card}>
            <p>{'★'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</p>
            {review.comment && <p>{review.comment}</p>}
            {review.reply && <p className="mt-2"><b>رد الصنايعي:</b> {review.reply}</p>}
          </div>
        ) : (
          <ActionForm key={JSON.stringify(review)} action={reviewAction} submit={review ? 'تعديل التقييم' : 'إرسال التقييم'}>
            <input type="hidden" name="request" value={request} />
            {Object.entries(criteria).map(([name, label]) => (
              <Select key={name} label={label} name={name} defaultValue={review?.[name as keyof typeof criteria] ?? ''} required>
                <option value="" disabled>اختر</option>
                {Object.entries(scores).reverse().map(([v, text]) => <option key={v} value={v}>{text}</option>)}
              </Select>
            ))}
            <Textarea label="تعليقك (اختياري)" name="comment" maxLength={1000} defaultValue={review?.comment ?? ''} />
          </ActionForm>
        )}
      </div>
    </Section>
  )
}
