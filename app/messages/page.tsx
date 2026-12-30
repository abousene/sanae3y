import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Badge, EmptyState, PageHeader, Section } from '@/components/ui/display'
import { cairoTime } from '@/lib/chat'
import { webClient } from '@/lib/supabase/server'
import { listConversations } from '@/services/chat'

export const metadata: Metadata = { title: 'الرسائل', robots: { index: false } }

export default async function Messages() {
  const supabase = await webClient()
  if (!(await supabase.auth.getUser()).data.user) redirect('/login')
  const list = await listConversations(supabase)

  return (
    <>
      <PageHeader title="الرسائل" />
      <Section>
        {list.length === 0 ? (
          <EmptyState title="لا توجد رسائل بعد">ابدأ المراسلة من ملف الصنايعي أو من عرض السعر.</EmptyState>
        ) : (
          <ul className="max-w-xl space-y-3">
            {list.map((c) => (
              <li key={c.id}>
                <Link href={`/messages/${c.id}`} className="block rounded-2xl border border-brand-100 bg-white p-4 hover:bg-brand-50">
                  <p className="flex justify-between gap-2 font-semibold">
                    {c.other_name}
                    {c.unread > 0 && <Badge tone="danger">{c.unread} جديدة</Badge>}
                  </p>
                  <p className="truncate text-muted">{c.last_body}</p>
                  {c.last_at && <p className="text-sm text-muted">{cairoTime(c.last_at)}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
