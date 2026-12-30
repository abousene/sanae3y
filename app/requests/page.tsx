import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ButtonLink } from '@/components/ui/button'
import { Alert, Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { quoteStatuses, statusNames, urgencies } from '@/lib/requests'
import { webClient } from '@/lib/supabase/server'
import { getMe } from '@/services/auth'
import { listRequests, myQuotations, type ServiceRequest } from '@/services/requests'

export const metadata: Metadata = { title: 'الطلبات', robots: { index: false } }

function RequestList({ items, empty }: { items: ServiceRequest[]; empty: string }) {
  if (!items.length) return <EmptyState title={empty} />
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/requests/${r.id}`} className="block h-full rounded-2xl border border-brand-100 bg-white p-4 hover:shadow-md">
            <span className="block text-lg font-semibold">{r.title}</span>
            <span className="block text-muted">طلب رقم {r.number}</span>
            <Badge>{statusNames[r.status]}</Badge> {r.urgency !== 'normal' && <Badge tone="warning">{urgencies[r.urgency]}</Badge>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export default async function Requests() {
  const supabase = await webClient()
  const me = await getMe(supabase)
  if (!me) redirect('/login')

  if (me.role === 'customer') {
    const items = await listRequests(supabase, { customer: me.id })
    return (
      <>
        <PageHeader title="طلباتي" />
        <Section>
          <div className="mb-4"><ButtonLink href="/requests/new">طلب خدمة جديد</ButtonLink></div>
          <RequestList items={items} empty="لا توجد طلبات بعد" />
        </Section>
      </>
    )
  }

  const [open, quotes, profile] = await Promise.all([
    listRequests(supabase, { open: true }),
    myQuotations(supabase, me.id),
    supabase.from('artisan_profiles').select('is_published').eq('user_id', me.id).single(),
  ])
  return (
    <>
      <PageHeader title="طلبات العملاء" />
      <Section title="طلبات متاحة لك">
        {!profile.data?.is_published && <div className="mb-4"><Alert tone="warning">انشر ملفك المهني أولًا لتظهر لك الطلبات.</Alert></div>}
        <RequestList items={open} empty="لا توجد طلبات متاحة الآن" />
      </Section>
      <Section title="عروضي">
        {quotes.length === 0 ? <EmptyState title="لم ترسل عروضًا بعد" /> : (
          <ul className="grid gap-3 md:grid-cols-2">
            {quotes.map((q) => (
              <li key={q.id}>
                <Link href={`/requests/${q.request_id}`} className="block rounded-2xl border border-brand-100 bg-white p-4 hover:shadow-md">
                  <span className="block font-semibold">{q.service_requests.title}</span>
                  <span className="block">{Number(q.price)} ج.م</span>
                  <Badge tone={q.status === 'accepted' ? 'success' : 'info'}>{quoteStatuses[q.status]}</Badge> <Badge>{statusNames[q.service_requests.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
