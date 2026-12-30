import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { notificationSettingsAction, readAllAction } from '@/app/actions/chat'
import { ActionForm } from '@/components/action-form'
import { Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { Checkbox } from '@/components/ui/field'
import { cairoTime, notificationCategories, notificationNames } from '@/lib/chat'
import { webClient } from '@/lib/supabase/server'
import { listNotifications } from '@/services/chat'

export const metadata: Metadata = { title: 'الإشعارات', robots: { index: false } }

export default async function Notifications() {
  const supabase = await webClient()
  if (!(await supabase.auth.getUser()).data.user) redirect('/login')
  const { notices, muted } = await listNotifications(supabase)

  return (
    <>
      <PageHeader title="الإشعارات" />
      <Section>
        {notices.length === 0 ? <EmptyState title="لا توجد إشعارات" /> : (
          <div className="max-w-xl space-y-3">
            {notices.some((n) => !n.read_at) && <ActionForm action={readAllAction} submit="تعليم الكل كمقروء" />}
            <ul className="space-y-2">
              {notices.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.conversation_id ? `/messages/${n.conversation_id}` : n.request_id ? `/requests/${n.request_id}` : '/account/artisan/verification'}
                    className="block rounded-2xl border border-brand-100 bg-white p-4 hover:bg-brand-50"
                  >
                    <p className="flex justify-between gap-2 font-semibold">
                      {notificationNames[n.type] ?? n.type}
                      {!n.read_at && <Badge tone="danger">جديد</Badge>}
                    </p>
                    <p className="text-sm text-muted">{cairoTime(n.created_at)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
      <Section title="إعدادات الإشعارات">
        <ActionForm key={muted.join()} action={notificationSettingsAction} submit="حفظ الإعدادات">
          {Object.entries(notificationCategories).map(([value, label]) => (
            <Checkbox key={value} label={label} name="category" value={value} defaultChecked={!muted.includes(value)} />
          ))}
        </ActionForm>
      </Section>
    </>
  )
}
