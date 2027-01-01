import type { Metadata } from 'next'
import { FeedList, FeedTabs } from '@/components/feed'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'
import { webClient } from '@/lib/supabase/server'
import { listFeed, viewer } from '@/services/posts'

export const metadata: Metadata = { title: 'الطلبات والخدمات' }

type Props = { searchParams: Promise<{ kind?: string; page?: string }> }

export default async function Services({ searchParams }: Props) {
  const q = await searchParams
  const kind = q.kind === 'request' || q.kind === 'offer' ? q.kind : ''
  const page = Math.max(1, Math.min(500, Number(q.page) || 1))
  const supabase = await webClient()
  const [items, who] = await Promise.all([listFeed(supabase, 'services', { kind, page }), viewer(supabase)])
  return (
    <>
      <PageHeader title="الطلبات والخدمات" lead="طلبات العملاء وخدمات الصنايعية" />
      <Section>
        <div className="mx-auto max-w-xl space-y-4">
          <FeedTabs path="/services" kind={kind} tabs={[['', 'الكل'], ['request', 'طلبات'], ['offer', 'خدمات']]} />
          {items.length === 0 ? (
            <EmptyState title="لا يوجد شيء هنا بعد"><ButtonLink href="/add">أضف أول منشور</ButtonLink></EmptyState>
          ) : (
            <FeedList items={items} viewer={who} path="/services" kind={kind} page={page} />
          )}
        </div>
      </Section>
    </>
  )
}
