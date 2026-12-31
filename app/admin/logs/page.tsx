import type { Metadata } from 'next'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, Section } from '@/components/ui/display'
import { cairoTime } from '@/lib/chat'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'سجل الإجراءات', robots: { index: false } }

type Row = { id: number; admin: string | null; action: string; target: string | null; created_at: string }

export default async function Logs({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { client, admin } = await requireAdmin('logs.read')
  const page = Number((await searchParams).page) || 1
  const rows = await query<Row[]>(client, 'admin_logs', { p_page: page })
  return (
    <>
      <AdminHeader title="سجل الإجراءات" permissions={admin.permissions} />
      <Section>
        {rows.length === 0 ? <EmptyState title="لا إجراءات مسجلة" /> : (
          <ul className="max-w-2xl space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="rounded-2xl border border-brand-100 bg-white p-3">
                <p className="font-semibold break-words">{r.action}</p>
                <p className="text-sm text-muted">{r.admin} — {cairoTime(r.created_at)}</p>
                <p dir="ltr" className="break-all text-sm text-muted">{r.target}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-3">
          {page > 1 && <ButtonLink variant="outline" href={`?page=${page - 1}`}>الأحدث</ButtonLink>}
          {rows.length === 50 && <ButtonLink variant="outline" href={`?page=${page + 1}`}>الأقدم</ButtonLink>}
        </div>
      </Section>
    </>
  )
}
