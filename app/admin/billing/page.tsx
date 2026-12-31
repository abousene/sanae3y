import type { Metadata } from 'next'
import { billingAction, cancelSubscriptionAction, grantSubscriptionAction, refundAction, savePlanAction } from '@/app/actions/admin'
import { ActionForm } from '@/components/action-form'
import { Alert, Badge, EmptyState, Section } from '@/components/ui/display'
import { Checkbox, Input, Select } from '@/components/ui/field'
import { cairoTime } from '@/lib/chat'
import { payMethods, type Plan } from '@/lib/plans'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'الاشتراكات', robots: { index: false } }

type Billing = {
  enabled: boolean; plans: Plan[]
  subscriptions: { id: string; artisan: string; plan: string; ends_at: string; active: boolean }[]
  payments: { id: string; artisan: string; amount: number; method: keyof typeof payMethods; reference: string; status: string; created_at: string }[]
}

const card = 'space-y-2 rounded-2xl border border-brand-100 bg-white p-4'
const summary = 'min-h-11 cursor-pointer py-2 font-semibold'

function PlanForm({ plan }: { plan?: Plan }) {
  return (
    <ActionForm action={savePlanAction} submit="حفظ الباقة">
      {plan ? <input type="hidden" name="code" value={plan.code} /> : <Input label="رمز الباقة (حروف إنجليزية صغيرة)" name="code" dir="ltr" pattern="[a-z0-9_]{2,30}" required />}
      <Input label="اسم الباقة" name="name" defaultValue={plan?.name_ar} required />
      <Input label="السعر الشهري بالجنيه" name="price_month" type="number" min="0" step="0.01" defaultValue={plan?.price_month ?? ''} />
      <Input label="السعر السنوي بالجنيه" name="price_year" type="number" min="0" step="0.01" defaultValue={plan?.price_year ?? ''} />
      <Input label="عدد صور المعرض" name="photo_limit" type="number" min="1" max="60" defaultValue={plan?.photo_limit ?? 12} required />
      <Input label="عروض الأسعار في الشهر (فارغ = بلا حد)" name="quote_limit" type="number" min="1" max="1000" defaultValue={plan?.monthly_quote_limit ?? ''} />
      <Checkbox label="ظهور مميز في البحث" name="featured" defaultChecked={plan?.featured} />
      <Checkbox label="الباقة متاحة" name="active" defaultChecked={plan?.is_active ?? true} />
    </ActionForm>
  )
}

export default async function BillingPage() {
  const { client, admin } = await requireAdmin('subscriptions.manage')
  const data = await query<Billing>(client, 'admin_billing')
  const paid = data.plans.filter((p) => p.code !== 'free' && p.is_active)
  return (
    <>
      <AdminHeader title="الاشتراكات" permissions={admin.permissions} />
      <Section>
        <div className="max-w-md space-y-3">
          <Alert tone={data.enabled ? 'warning' : 'success'}>{data.enabled ? 'الباقات المدفوعة مفعّلة.' : 'الباقات مقفلة: الكل مجاني، ولا يظهر أي سعر.'}</Alert>
          {admin.permissions.includes('admins.manage') && (
            <details key={String(data.enabled)}>
              <summary className={summary}>{data.enabled ? 'قفل الباقات المدفوعة' : 'تفعيل الباقات المدفوعة'}</summary>
              <ActionForm action={billingAction} submit="تأكيد">
                <input type="hidden" name="enabled" value={data.enabled ? '0' : '1'} />
                <p>التفعيل يطبق حدود كل باقة على كل الصنايعية. تحصيل أموال يتطلب خطة استضافة مدفوعة (Vercel Pro).</p>
              </ActionForm>
            </details>
          )}
        </div>
      </Section>
      <Section title="الباقات">
        <div className="max-w-md space-y-2">
          {data.plans.map((p) => (
            <details key={p.code} className={card}>
              <summary className={summary}>{p.name_ar}</summary>
              <PlanForm plan={p} />
            </details>
          ))}
          <details className={card}>
            <summary className={summary}>باقة جديدة</summary>
            <PlanForm />
          </details>
        </div>
      </Section>
      <Section title="تسجيل اشتراك أو تجديد">
        <ActionForm action={grantSubscriptionAction} submit="تسجيل الاشتراك">
          <Input label="رقم موبايل الصنايعي" name="phone" inputMode="tel" dir="ltr" required />
          <Select label="الباقة" name="plan">{paid.map((p) => <option key={p.code} value={p.code}>{p.name_ar}</option>)}</Select>
          <Select label="المدة" name="period" defaultValue="month">
            <option value="month">شهر</option>
            <option value="year">سنة</option>
          </Select>
          <Input label="المبلغ المستلم (صفر = منحة)" name="amount" type="number" min="0" step="0.01" defaultValue="0" required />
          <Select label="طريقة الدفع" name="method" defaultValue="">
            <option value="">بدون دفع</option>
            {Object.entries(payMethods).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Select>
          <Input label="رقم العملية أو الإيصال" name="reference" dir="ltr" maxLength={80} />
        </ActionForm>
      </Section>
      <Section title="آخر الاشتراكات">
        {data.subscriptions.length === 0 ? <EmptyState title="لا اشتراكات" /> : (
          <ul className="max-w-md space-y-3">
            {data.subscriptions.map((s) => (
              <li key={s.id} className={card}>
                <p className="font-semibold">{s.artisan} — {s.plan} <Badge tone={s.active ? 'success' : 'warning'}>{s.active ? 'سارٍ' : 'منتهٍ'}</Badge></p>
                <p className="text-muted">ينتهي: {cairoTime(s.ends_at)}</p>
                {s.active && (
                  <details>
                    <summary className={`${summary} text-danger`}>إلغاء الاشتراك</summary>
                    <ActionForm action={cancelSubscriptionAction} submit="تأكيد الإلغاء">
                      <input type="hidden" name="id" value={s.id} />
                      <Input label="سبب الإلغاء" name="reason" minLength={5} maxLength={200} required />
                    </ActionForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="آخر المدفوعات">
        {data.payments.length === 0 ? <EmptyState title="لا مدفوعات" /> : (
          <ul className="max-w-md space-y-3">
            {data.payments.map((p) => (
              <li key={p.id} className={card}>
                <p className="font-semibold">{p.artisan} — {Number(p.amount)} ج.م {p.status === 'refunded' && <Badge tone="danger">مُستردة</Badge>}</p>
                <p>{payMethods[p.method]} — <bdi dir="ltr">{p.reference}</bdi></p>
                <p className="text-muted">{cairoTime(p.created_at)}</p>
                {p.status === 'confirmed' && (
                  <details>
                    <summary className={summary}>تسجيل استرداد</summary>
                    <ActionForm action={refundAction} submit="تأكيد الاسترداد">
                      <input type="hidden" name="id" value={p.id} />
                      <Input label="سبب الاسترداد" name="reason" minLength={5} maxLength={200} required />
                    </ActionForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
