import type { Metadata } from 'next'
import { resolveDisputeAction } from '@/app/actions/admin'
import { ActionForm } from '@/components/action-form'
import { EmptyState, Section } from '@/components/ui/display'
import { Textarea } from '@/components/ui/field'
import { cairoTime } from '@/lib/chat'
import { disputeReasons } from '@/lib/requests'
import { query, signedUrls } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'النزاعات', robots: { index: false } }

type Row = {
  id: string; request_number: number; title: string; reason: keyof typeof disputeReasons; details: string; created_at: string
  customer: string; artisan: string; opened_by_customer: boolean; notes: { customer: boolean; body: string }[]; evidence: string[]
}

export default async function Disputes() {
  const { client, admin } = await requireAdmin('disputes.manage')
  const rows = await query<Row[]>(client, 'admin_disputes')
  const items = await Promise.all(rows.map(async (d) => ({ ...d, urls: await signedUrls(client, 'dispute-evidence', d.evidence) })))
  return (
    <>
      <AdminHeader title="النزاعات المفتوحة" permissions={admin.permissions} />
      <Section>
        {items.length === 0 ? <EmptyState title="لا نزاعات مفتوحة" /> : (
          <ul className="max-w-2xl space-y-6">
            {items.map((d) => (
              <li key={d.id} className="space-y-3 rounded-2xl border border-brand-100 bg-white p-4">
                <p className="font-semibold">طلب {d.request_number}: {d.title}</p>
                <p>العميل: {d.customer} — الصنايعي: {d.artisan}</p>
                <p>{disputeReasons[d.reason]} — فتحه {d.opened_by_customer ? 'العميل' : 'الصنايعي'}، <span className="text-muted">{cairoTime(d.created_at)}</span></p>
                <p className="whitespace-pre-line">{d.details}</p>
                {d.notes.map((n, i) => <p key={i} className="rounded-xl bg-brand-50 p-3"><b>{n.customer ? 'العميل' : 'الصنايعي'}:</b> {n.body}</p>)}
                <div className="grid grid-cols-2 gap-2">
                  {d.urls.map((url, i) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`دليل ${i + 1}`} className="w-full rounded-xl" /></a>)}
                </div>
                <ActionForm action={resolveDisputeAction} submit="إصدار القرار وإغلاق الطلب">
                  <input type="hidden" name="id" value={d.id} />
                  <Textarea label="القرار وأسبابه (يراه الطرفان)" name="resolution" minLength={10} maxLength={2000} required />
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
