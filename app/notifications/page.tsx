import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { notificationSettingsAction, readAllAction } from '@/app/actions/chat'
import { ActionForm } from '@/components/action-form'
import { PushToggle } from '@/components/push-toggle'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'
import { Checkbox } from '@/components/ui/field'
import { Icon, type IconName } from '@/components/ui/icons'
import { clockTime, dayLabel, noticeHref, notificationCategories, notificationNames } from '@/lib/chat'
import { webClient } from '@/lib/supabase/server'
import { pushKeys } from '@/services/push'
import { listNotifications } from '@/services/chat'

export const metadata: Metadata = { title: 'الإشعارات', robots: { index: false } }

const iconFor = (type: string): IconName =>
  type === 'message' ? 'chat' : type === 'comment' ? 'users' : type.startsWith('review') ? 'star'
    : type.startsWith('verification') || type.startsWith('disput') ? 'shield' : type.includes('quot') || type === 'new_request' ? 'briefcase' : 'bell'

export default async function Notifications() {
  const supabase = await webClient()
  if (!(await supabase.auth.getUser()).data.user) redirect('/login')
  const { notices, muted } = await listNotifications(supabase)
  const keys = await pushKeys(supabase)
  const device = (await cookies()).get('push-device')?.value ?? null
  const unread = notices.filter((n) => !n.read_at).length
  const days = [...new Set(notices.map((n) => dayLabel(n.created_at)))]

  return (
    <>
      <PageHeader title="الإشعارات" lead={unread ? `${unread} غير مقروءة` : 'لا جديد'} />
      <Section>
        <div className="mx-auto max-w-xl space-y-5">
          {keys && <PushToggle publicKey={keys.publicKey} saved={device} />}
          {unread > 0 && <ActionForm action={readAllAction} submit="تعليم الكل كمقروء" />}
          {notices.length === 0 && <EmptyState title="لا توجد إشعارات">سيظهر هنا كل جديد يخصك.</EmptyState>}
          {days.map((day) => (
            <div key={day}>
              <h2 className="mb-2 text-sm font-bold text-muted" suppressHydrationWarning>{day}</h2>
              <ul className="divide-y divide-brand-100 overflow-hidden rounded-2xl border border-brand-100 bg-white">
                {notices.filter((n) => dayLabel(n.created_at) === day).map((n) => (
                  <li key={n.id}>
                    <Link href={noticeHref(n)} className={`flex items-center gap-3 p-3 hover:bg-brand-100 ${n.read_at ? '' : 'bg-brand-50'}`}>
                      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${n.read_at ? 'bg-sand text-muted' : 'bg-brand-700 text-white'}`}>
                        <Icon name={iconFor(n.type)} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block ${n.read_at ? '' : 'font-bold'}`}>{notificationNames[n.type] ?? n.type}</span>
                        <span className="block text-xs text-muted" suppressHydrationWarning>{clockTime(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="size-3 shrink-0 rounded-full bg-danger"><span className="sr-only">جديد</span></span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <details className="rounded-2xl border border-brand-100 bg-white p-4">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-bold"><Icon name="settings" className="size-5" />إعدادات الإشعارات</summary>
            <div className="pt-3">
              <ActionForm action={notificationSettingsAction} submit="حفظ الإعدادات">
                {Object.entries(notificationCategories).map(([value, label]) => (
                  <Checkbox key={value} label={label} name="category" value={value} defaultChecked={!muted.includes(value)} />
                ))}
              </ActionForm>
            </div>
          </details>
        </div>
      </Section>
    </>
  )
}
