import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ButtonLink } from '@/components/ui/button'
import { Alert, Card, PageHeader, Section } from '@/components/ui/display'
import { cairoTime } from '@/lib/chat'
import { payMethods, planFeatures, type Plan } from '@/lib/plans'
import { webClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'باقتي', robots: { index: false } }

type MyPlan = {
  enabled: boolean; code: string; name: string; photo_limit: number; quote_limit: number | null; featured: boolean
  ends_at: string | null; quotes_used: number; plans: Plan[]
  payments: { amount: number; method: keyof typeof payMethods; status: string; created_at: string }[]
}

export default async function PlanPage() {
  const client = await webClient()
  if (!(await client.auth.getUser()).data.user) redirect('/login')
  const { data, error } = await client.rpc('my_plan')
  if (error) redirect('/account')
  const me = data as MyPlan
  const days = me.ends_at ? Math.ceil((Date.parse(me.ends_at) - Date.now()) / 86400_000) : null

  return (
    <>
      <PageHeader title="باقتي" />
      <Section>
        {!me.enabled ? (
          <Alert tone="success">كل المميزات مجانية حاليًا. لا توجد رسوم.</Alert>
        ) : (
          <div className="max-w-md space-y-3">
            {days !== null && days <= 7 && <Alert tone="warning">اشتراكك ينتهي خلال {days} يوم. صورك وأعمالك لا تُحذف عند الانتهاء.</Alert>}
            <Card title={`باقتك: ${me.name}`}>
              <ul className="list-inside list-disc">
                <li>حد صور المعرض: {me.photo_limit}</li>
                <li>عروض هذا الشهر: {me.quotes_used}{me.quote_limit ? ` من ${me.quote_limit}` : ''}</li>
                {me.featured && <li>ظهور مميز في البحث</li>}
                {me.ends_at && <li>تنتهي: {cairoTime(me.ends_at)}</li>}
              </ul>
            </Card>
          </div>
        )}
        <div className="mt-4"><ButtonLink href="/account/artisan" variant="outline">رجوع للملف المهني</ButtonLink></div>
      </Section>
      {me.enabled && (
        <Section title="الباقات">
          <div className="grid max-w-2xl gap-3 md:grid-cols-2">
            {me.plans.map((p) => (
              <Card key={p.code} title={p.name_ar}>
                <p className="font-semibold">{p.price_month ? `${Number(p.price_month)} ج.م شهريًا — ${Number(p.price_year)} ج.م سنويًا` : 'مجانًا'}</p>
                <ul className="list-inside list-disc">{planFeatures(p).map((f) => <li key={f}>{f}</li>)}</ul>
              </Card>
            ))}
          </div>
          <p className="mt-3">للاشتراك أو التجديد تواصل مع الإدارة من صفحة <a className="underline" href="/contact">اتصل بنا</a>. الدفع الإلكتروني من الموقع غير متاح بعد.</p>
          <p className="text-muted">بعد انتهاء الاشتراك ترجع للباقة المجانية. لا يُحذف شيء، ولا تقدر تضيف فوق حدودها.</p>
        </Section>
      )}
      {me.payments.length > 0 && (
        <Section title="سجل المدفوعات">
          <ul className="max-w-md space-y-2">
            {me.payments.map((p, i) => (
              <li key={i} className="rounded-2xl border border-brand-100 bg-white p-3">
                {Number(p.amount)} ج.م — {payMethods[p.method]}{p.status === 'refunded' && ' (مُستردة)'}<span className="block text-sm text-muted">{cairoTime(p.created_at)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
