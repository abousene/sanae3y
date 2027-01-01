import type { Metadata } from 'next'
import Link from 'next/link'
import { complaintStatusAction, moderateContentAction, moderateReviewAction } from '@/app/actions/admin'
import { ActionForm } from '@/components/action-form'
import { EmptyState, Section } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { cairoTime } from '@/lib/chat'
import { kindNames } from '@/lib/posts'
import { complaintReasons } from '@/lib/requests'
import { reportReasons } from '@/lib/reviews'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'البلاغات', robots: { index: false } }

type Complaint = { id: string; reporter: string; target_id: string; target: string; reason: keyof typeof complaintReasons; details: string; status: string; created_at: string }
type Review = { id: string; artisan_id: string; artisan: string; customer: string; stars: number; comment: string | null; reply: string | null; status: string; reports: number; reasons: (keyof typeof reportReasons)[] }

type Content = { id: string; kind: 'post' | 'comment' | 'request'; author: string; content: string; image_path: string | null; reports: number; reasons: string[] }

const card = 'space-y-2 rounded-2xl border border-brand-100 bg-white p-4'

export default async function Moderation() {
  const { client, admin } = await requireAdmin('complaints.manage')
  const complaints = await query<Complaint[]>(client, 'admin_complaints')
  const reviews = admin.permissions.includes('reviews.manage') ? await query<Review[]>(client, 'admin_reported_reviews') : []
  const content = await query<Content[]>(client, 'admin_content_reports')
  return (
    <>
      <AdminHeader title="البلاغات" permissions={admin.permissions} />
      <Section title="بلاغات عن صنايعية">
        {complaints.length === 0 ? <EmptyState title="لا بلاغات مفتوحة" /> : (
          <ul className="max-w-2xl space-y-4">
            {complaints.map((c) => (
              <li key={c.id} className={card}>
                <p className="font-semibold">عن <Link className="underline" href={`/artisans/${c.target_id}`}>{c.target}</Link> — {complaintReasons[c.reason]}</p>
                <p>المبلّغ: {c.reporter} — <span className="text-muted">{cairoTime(c.created_at)}</span></p>
                <p className="whitespace-pre-line">{c.details}</p>
                <ActionForm action={complaintStatusAction} submit="تحديث البلاغ">
                  <input type="hidden" name="id" value={c.id} />
                  <Select label="الحالة" name="status" defaultValue={c.status === 'new' ? 'review' : 'resolved'}>
                    <option value="review">قيد المراجعة</option>
                    <option value="resolved">تم الحل</option>
                    <option value="closed">مغلق</option>
                  </Select>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="منشورات وتعليقات مُبلَّغ عنها">
        {content.length === 0 ? <EmptyState title="لا محتوى مُبلَّغ عنه" /> : (
          <ul className="max-w-2xl space-y-4">
            {content.map((c) => (
              <li key={c.id} className={card}>
                <p className="font-semibold">{c.kind === 'comment' ? 'تعليق' : kindNames[c.kind]} — {c.author}</p>
                <p className="whitespace-pre-line break-words">{c.content}</p>
                {c.image_path && <p className="text-muted">يحتوي على صورة.</p>}
                <p>البلاغات: {c.reports} ({c.reasons.join('، ')})</p>
                <ActionForm action={moderateContentAction} submit="حفظ القرار">
                  <input type="hidden" name="id" value={c.id} />
                  <Select label="القرار" name="remove" defaultValue="0">
                    <option value="0">إبقاء المحتوى</option>
                    <option value="1">حذف من العرض العام</option>
                  </Select>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="تقييمات مُبلَّغ عنها">
        {reviews.length === 0 ? <EmptyState title="لا تقييمات مُبلَّغ عنها">لا يُخفى تقييم لمجرد اختلاف الرأي.</EmptyState> : (
          <ul className="max-w-2xl space-y-4">
            {reviews.map((r) => (
              <li key={r.id} className={card}>
                <p className="font-semibold">{r.customer} عن {r.artisan} — {r.stars} من 5</p>
                {r.comment && <p>{r.comment}</p>}
                {r.reply && <p className="text-muted">الرد: {r.reply}</p>}
                <p>البلاغات: {r.reports} ({r.reasons.map((x) => reportReasons[x]).join('، ')})</p>
                <ActionForm action={moderateReviewAction} submit="حفظ الإجراء">
                  <input type="hidden" name="id" value={r.id} />
                  <Select label="الإجراء" name="hidden" defaultValue="0">
                    <option value="0">إبقاء التقييم ظاهرًا</option>
                    <option value="1">إخفاء التقييم</option>
                  </Select>
                  <Input label="سبب الإجراء (يُسجل)" name="note" minLength={10} maxLength={300} required />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
