import type { Metadata } from 'next'
import { setAdminAction } from '@/app/actions/admin'
import { ActionForm } from '@/components/action-form'
import { Badge, Section } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { roles } from '@/lib/admin'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'المشرفون', robots: { index: false } }

type Row = { user_id: string; full_name: string; phone: string | null; role_code: keyof typeof roles; is_active: boolean }

export default async function Admins() {
  const { client, admin } = await requireAdmin('admins.manage')
  const rows = await query<Row[]>(client, 'admin_list_admins')
  return (
    <>
      <AdminHeader title="المشرفون" permissions={admin.permissions} />
      <Section>
        <ul className="max-w-md space-y-3">
          {rows.map((a) => (
            <li key={a.user_id} className="rounded-2xl border border-brand-100 bg-white p-4">
              <p className="font-semibold">{a.full_name} <Badge>{roles[a.role_code]}</Badge> {!a.is_active && <Badge tone="danger">معطل</Badge>}</p>
              <p><bdi dir="ltr">{a.phone}</bdi></p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="إضافة أو تعديل مشرف">
        <ActionForm action={setAdminAction} submit="حفظ المشرف">
          <Input label="رقم موبايل حساب مسجل" name="phone" inputMode="tel" dir="ltr" required />
          <Select label="الدور" name="role" defaultValue="support">
            {Object.entries(roles).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
          </Select>
          <Select label="الحالة" name="active" defaultValue="1">
            <option value="1">مفعّل</option>
            <option value="0">معطل</option>
          </Select>
        </ActionForm>
      </Section>
    </>
  )
}
