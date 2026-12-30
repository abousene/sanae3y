import { cancelAction, disputeAction, noteAction, stepAction, withdrawDisputeAction } from '@/app/actions/requests'
import { cairoDate, disputeReasons, disputeStatuses } from '@/lib/requests'
import type { getRequest } from '@/services/requests'
import { ActionForm } from './action-form'
import { PhotoForm } from './photo-form'
import { Alert, Badge, Section } from './ui/display'
import { Input, Select, Textarea } from './ui/field'

type Request = NonNullable<Awaited<ReturnType<typeof getRequest>>>

const summary = 'min-h-11 cursor-pointer py-2 font-semibold text-danger'

/** التنفيذ والإلغاء والنزاع. الأزرار للتسهيل فقط؛ قاعدة البيانات هي التي تسمح أو ترفض. */
export function Execution({ r, uid }: { r: Request; uid: string }) {
  const owner = r.customer_id === uid
  const artisan = r.booking?.artisan_id === uid
  const party = Boolean(r.booking) && (owner || artisan)
  const canCancel = (owner && ['draft', 'published', 'offers'].includes(r.status)) || (party && ['selected', 'agreed', 'scheduled'].includes(r.status))
  const canDispute = party && ['agreed', 'scheduled', 'in_progress', 'completed'].includes(r.status)

  const step = (name: string, label: string) => (
    <ActionForm action={stepAction} submit={label}>
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="step" value={name} />
    </ActionForm>
  )

  return (
    <>
      {party && r.booking && r.status !== 'cancelled' && (
        <Section title="التنفيذ">
          <div className="max-w-md space-y-4">
            <p>السعر المتفق عليه: {Number(r.booking.price)} ج.م</p>
            {r.booking.scheduled_date && <p>موعد التنفيذ: <bdi dir="ltr">{r.booking.scheduled_date}</bdi></p>}
            {artisan && r.status === 'selected' && step('confirm', 'تأكيد الاتفاق')}
            {artisan && (r.status === 'agreed' || r.status === 'scheduled') && (
              <>
                <ActionForm action={stepAction} submit="حفظ الموعد">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="step" value="schedule" />
                  <Input label="تحديد موعد التنفيذ" name="date" type="date" min={cairoDate()} defaultValue={r.booking.scheduled_date ?? ''} required />
                </ActionForm>
                {step('start', 'بدأت العمل')}
              </>
            )}
            {artisan && r.status === 'in_progress' && step('complete', 'أنهيت العمل')}
            {owner && r.status === 'selected' && <Alert>بانتظار تأكيد الصنايعي للاتفاق.</Alert>}
            {owner && r.status === 'completed' && (
              <>
                <Alert tone="warning">أعلن الصنايعي اكتمال العمل. أكد الاستلام إذا كان كل شيء سليمًا.</Alert>
                {step('close', 'تأكيد الاستلام')}
              </>
            )}
            {artisan && r.status === 'completed' && <Alert>بانتظار تأكيد العميل.</Alert>}
            {r.status === 'closed' && <Alert tone="success">انتهى الطلب.</Alert>}
          </div>
        </Section>
      )}

      {r.status === 'cancelled' && r.cancelled_by && (
        <Section><Alert tone="warning">ألغاه {r.cancelled_by === uid ? 'أنت' : owner ? 'الصنايعي' : 'العميل'}.</Alert></Section>
      )}

      {r.disputes.length > 0 && (
        <Section title="النزاعات">
          <ul className="max-w-xl space-y-4">
            {r.disputes.map((d) => {
              const open = d.status === 'new' || d.status === 'review' || d.status === 'waiting'
              return (
                <li key={d.id} className="space-y-3 rounded-2xl border border-brand-100 bg-white p-4">
                  <p className="font-semibold">{disputeReasons[d.reason]} <Badge tone={open ? 'warning' : 'info'}>{disputeStatuses[d.status]}</Badge></p>
                  <p className="text-muted">فتحه {d.opened_by === uid ? 'أنت' : 'الطرف الآخر'}</p>
                  <p className="whitespace-pre-line">{d.details}</p>
                  {d.notes.map((n) => <p key={n.id} className="rounded-xl bg-brand-50 p-3"><b>{n.author_id === uid ? 'أنت' : 'الطرف الآخر'}:</b> {n.body}</p>)}
                  {d.evidence.length > 0 && (
                    <ul className="grid grid-cols-2 gap-2">
                      {d.evidence.map((url, i) => <li key={url}><img src={url} alt={`دليل ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" /></li>)}
                    </ul>
                  )}
                  {d.resolution && <Alert tone="success">قرار الإدارة: {d.resolution}</Alert>}
                  {open && party && (
                    <>
                      <ActionForm key={d.notes.length} action={noteAction} submit="إضافة رد">
                        <input type="hidden" name="dispute" value={d.id} />
                        <Textarea label="ردك" name="note" minLength={2} maxLength={1000} required />
                      </ActionForm>
                      <PhotoForm kind="evidence" request={d.id} label="أضف صورة كدليل (حتى 4)" submit="رفع الدليل" />
                      {d.opened_by === uid && (
                        <ActionForm action={withdrawDisputeAction} submit="سحب النزاع"><input type="hidden" name="dispute" value={d.id} /></ActionForm>
                      )}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      {(canCancel || canDispute) && (
        <Section title="الإلغاء والمشاكل">
          {canDispute && (
            <details>
              <summary className={summary}>عندي مشكلة وأريد فتح نزاع</summary>
              <ActionForm action={disputeAction} submit="فتح النزاع">
                <input type="hidden" name="id" value={r.id} />
                <Select label="سبب النزاع" name="reason">
                  {Object.entries(disputeReasons).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
                </Select>
                <Textarea label="اشرح المشكلة" name="details" minLength={10} maxLength={2000} required />
              </ActionForm>
            </details>
          )}
          {canCancel && (
            <details>
              <summary className={summary}>أريد إلغاء الطلب</summary>
              <ActionForm action={cancelAction} submit="تأكيد الإلغاء">
                <input type="hidden" name="id" value={r.id} />
                <Input label={r.booking ? 'سبب الإلغاء' : 'سبب الإلغاء (اختياري)'} name="reason" maxLength={300} required={Boolean(r.booking)} />
              </ActionForm>
            </details>
          )}
        </Section>
      )}
    </>
  )
}
