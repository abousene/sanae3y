import type { Metadata } from 'next'
import { verificationDecisionAction } from '@/app/actions/admin'
import { ActionForm } from '@/components/action-form'
import { EmptyState, Section } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { cairoTime } from '@/lib/chat'
import { documentKinds } from '@/lib/reviews'
import { query, signedUrls } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'طلبات التوثيق', robots: { index: false } }

type Row = {
  id: string; artisan_id: string; legal_name: string; account_name: string; phone: string | null; submitted_at: string
  documents: { kind: keyof typeof documentKinds; path: string }[]
}

export default async function Verifications() {
  const { client, admin } = await requireAdmin('verification.manage')
  const rows = await query<Row[]>(client, 'admin_verifications')
  const items = await Promise.all(rows.map(async (r) => ({ ...r, urls: await signedUrls(client, 'identity-docs', r.documents.map((d) => d.path)) })))
  return (
    <>
      <AdminHeader title="طلبات التوثيق" permissions={admin.permissions} />
      <Section>
        {items.length === 0 ? <EmptyState title="لا طلبات بانتظار المراجعة" /> : (
          <ul className="max-w-2xl space-y-6">
            {items.map((r) => (
              <li key={r.id} className="space-y-3 rounded-2xl border border-brand-100 bg-white p-4">
                <p className="font-semibold">{r.legal_name}</p>
                <p>اسم الحساب: {r.account_name} — <bdi dir="ltr">{r.phone}</bdi></p>
                <p className="text-muted">{cairoTime(r.submitted_at)}</p>
                <div className="grid grid-cols-2 gap-2">
                  {r.documents.map((d, i) => (
                    <a key={d.path} href={r.urls[i]} target="_blank" rel="noreferrer">
                      <img src={r.urls[i]} alt={documentKinds[d.kind]} className="w-full rounded-xl border border-brand-100" />
                    </a>
                  ))}
                </div>
                <ActionForm action={verificationDecisionAction} submit="حفظ القرار">
                  <input type="hidden" name="id" value={r.id} />
                  <Select label="القرار" name="decision" defaultValue="" required>
                    <option value="" disabled>اختر</option>
                    <option value="verified">قبول وتوثيق</option>
                    <option value="needs_info">يحتاج استكمال</option>
                    <option value="rejected">رفض</option>
                  </Select>
                  <Input label="السبب (إلزامي عند الرفض أو الاستكمال)" name="note" maxLength={500} />
                  <p className="text-sm text-muted">بعد القبول أو الرفض تُحذف صور الهوية نهائيًا.</p>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
