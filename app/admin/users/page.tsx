import type { Metadata } from 'next'
import { userStatusAction } from '@/app/actions/admin'
import { ActionForm } from '@/components/action-form'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, EmptyState, Section } from '@/components/ui/display'
import { Input } from '@/components/ui/field'
import { cairoTime } from '@/lib/chat'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'المستخدمون', robots: { index: false } }

type User = { id: string; full_name: string; phone: string | null; role: 'customer' | 'artisan'; status: 'active' | 'suspended'; created_at: string; total: number }

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { client, admin, uid } = await requireAdmin('users.read')
  const { q = '', page: raw } = await searchParams
  const page = Number(raw) || 1
  const users = await query<User[]>(client, 'admin_users_list', { p_query: q, p_page: page })
  const total = Number(users[0]?.total ?? 0)
  const canSuspend = admin.permissions.includes('users.suspend')
  return (
    <>
      <AdminHeader title="المستخدمون" permissions={admin.permissions} />
      <Section>
        <form className="mb-4 flex max-w-md items-end gap-2">
          <div className="grow"><Input label="بحث بالاسم أو الرقم" name="q" defaultValue={q} /></div>
          <Button type="submit">بحث</Button>
        </form>
        {users.length === 0 ? <EmptyState title="لا نتائج" /> : (
          <ul className="max-w-2xl space-y-3">
            {users.map((u) => (
              <li key={u.id} className="rounded-2xl border border-brand-100 bg-white p-4">
                <p className="flex flex-wrap gap-2 font-semibold">
                  {u.full_name} <Badge>{u.role === 'artisan' ? 'صنايعي' : 'عميل'}</Badge>
                  {u.status === 'suspended' && <Badge tone="danger">موقوف</Badge>}
                </p>
                <p><bdi dir="ltr">{u.phone ?? '—'}</bdi> — <span className="text-muted">{cairoTime(u.created_at)}</span></p>
                {u.role === 'artisan' && <ButtonLink variant="outline" href={`/artisans/${u.id}`}>ملفه المهني</ButtonLink>}
                {canSuspend && u.id !== uid && (
                  <details key={u.status}>
                    <summary className="min-h-11 cursor-pointer py-2 font-semibold text-danger">{u.status === 'active' ? 'إيقاف الحساب' : 'إعادة التفعيل'}</summary>
                    <ActionForm action={userStatusAction} submit={u.status === 'active' ? 'تأكيد الإيقاف' : 'تأكيد التفعيل'}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="suspend" value={u.status === 'active' ? '1' : '0'} />
                      <Input label="السبب (يُسجل)" name="reason" minLength={5} maxLength={200} required />
                    </ActionForm>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-3">
          {page > 1 && <ButtonLink variant="outline" href={`?q=${encodeURIComponent(q)}&page=${page - 1}`}>السابق</ButtonLink>}
          {page * 20 < total && <ButtonLink variant="outline" href={`?q=${encodeURIComponent(q)}&page=${page + 1}`}>التالي</ButtonLink>}
        </div>
      </Section>
    </>
  )
}
