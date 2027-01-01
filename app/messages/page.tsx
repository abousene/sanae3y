import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Avatar } from '@/components/avatar'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'
import { clockTime, dayLabel } from '@/lib/chat'
import { webClient } from '@/lib/supabase/server'
import { avatarsFor, listConversations } from '@/services/chat'

export const metadata: Metadata = { title: 'الرسائل', robots: { index: false } }

export default async function Messages() {
  const supabase = await webClient()
  if (!(await supabase.auth.getUser()).data.user) redirect('/login')
  const list = await listConversations(supabase)
  const avatars = await avatarsFor(supabase, list.map((c) => c.other_id))

  return (
    <>
      <PageHeader title="الرسائل" />
      <Section>
        {list.length === 0 ? (
          <EmptyState title="لا توجد رسائل بعد">ابدأ المراسلة من ملف الصنايعي أو من عرض السعر.</EmptyState>
        ) : (
          <ul className="mx-auto max-w-2xl divide-y divide-brand-100 overflow-hidden rounded-2xl border border-brand-100 bg-white">
            {list.map((c) => {
              const unread = c.unread > 0
              const day = c.last_at ? dayLabel(c.last_at) : ''
              return (
                <li key={c.id}>
                  <Link href={`/messages/${c.id}`} className="flex items-center gap-3 p-3 hover:bg-brand-50">
                    <Avatar path={avatars.get(c.other_id) ?? null} name={c.other_name} className="size-14 text-xl" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-bold">{c.other_name}</span>
                        {c.last_at && <span className={`shrink-0 text-xs ${unread ? 'font-bold text-brand-700' : 'text-muted'}`}>{day === 'اليوم' ? clockTime(c.last_at) : day}</span>}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate ${unread ? 'font-semibold' : 'text-muted'}`}>{c.last_body}</span>
                        {unread && (
                          <span className="min-w-6 shrink-0 rounded-full bg-danger px-1.5 text-center text-xs font-bold leading-6 text-white">
                            {c.unread}<span className="sr-only"> جديدة</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Section>
    </>
  )
}
