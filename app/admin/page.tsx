import type { Metadata } from 'next'
import { Card, Section } from '@/components/ui/display'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from './guard'

export const metadata: Metadata = { title: 'لوحة الإدارة', robots: { index: false } }

const labels = {
  verifications: 'توثيق ينتظرك', disputes: 'نزاعات مفتوحة', complaints: 'بلاغات عن صنايعية', review_reports: 'تقييمات مُبلَّغ عنها', deletions: 'طلبات حذف حساب',
  customers: 'العملاء', artisans: 'الصنايعية', published: 'ملفات منشورة', verified: 'موثقون', new_7_days: 'تسجيلات آخر 7 أيام',
  requests: 'كل الطلبات', active: 'طلبات نشطة', completed: 'طلبات مكتملة', cancelled: 'طلبات ملغاة',
}

export default async function AdminHome() {
  const { client, admin } = await requireAdmin()
  const stats = await query<Record<keyof typeof labels, number>>(client, 'admin_stats')
  return (
    <>
      <AdminHeader title="الرئيسية" permissions={admin.permissions} />
      <Section>
        <p className="mb-4 text-muted">دورك: {admin.role_name}</p>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Object.entries(labels).map(([key, label]) => (
            <li key={key}><Card title={label}><span className="text-3xl font-extrabold text-ink">{stats[key as keyof typeof labels]}</span></Card></li>
          ))}
        </ul>
      </Section>
    </>
  )
}
