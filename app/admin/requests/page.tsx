import type { Metadata } from 'next'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, EmptyState, Section } from '@/components/ui/display'
import { Select } from '@/components/ui/field'
import { cairoTime } from '@/lib/chat'
import { statusNames, type RequestStatus } from '@/lib/requests'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'الطلبات', robots: { index: false } }

type Row = { number: number; title: string; status: RequestStatus; profession: string; governorate: string; customer: string; artisan: string | null; price: number | null; created_at: string; total: number }

export default async function Requests({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { client, admin } = await requireAdmin('users.read')
  const params = await searchParams
  const status = Object.hasOwn(statusNames, params.status ?? '') ? params.status! : ''
  const page = Number(params.page) || 1
  const rows = await query<Row[]>(client, 'admin_requests', { p_status: status, p_page: page })
  return (
    <>
      <AdminHeader title="الطلبات" permissions={admin.permissions} />
      <Section>
        <form className="mb-4 flex max-w-md items-end gap-2">
          <div className="grow">
            <Select label="الحالة" name="status" defaultValue={status}>
              <option value="">كل الحالات</option>
              {Object.entries(statusNames).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
            </Select>
          </div>
          <Button type="submit">تصفية</Button>
        </form>
        {rows.length === 0 ? <EmptyState title="لا طلبات" /> : (
          <ul className="max-w-2xl space-y-3">
            {rows.map((r) => (
              <li key={r.number} className="rounded-2xl border border-brand-100 bg-white p-4">
                <p className="font-semibold">{r.number}. {r.title} <Badge>{statusNames[r.status]}</Badge></p>
                <p>{r.profession} — {r.governorate}</p>
                <p>العميل: {r.customer}{r.artisan && ` — الصنايعي: ${r.artisan} (${Number(r.price)} ج.م)`}</p>
                <p className="text-sm text-muted">{cairoTime(r.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-3">
          {page > 1 && <ButtonLink variant="outline" href={`?status=${status}&page=${page - 1}`}>السابق</ButtonLink>}
          {page * 20 < Number(rows[0]?.total ?? 0) && <ButtonLink variant="outline" href={`?status=${status}&page=${page + 1}`}>التالي</ButtonLink>}
        </div>
      </Section>
    </>
  )
}
