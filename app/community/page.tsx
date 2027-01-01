import type { Metadata } from 'next'
import { FeedList, FeedTabs } from '@/components/feed'
import { ButtonLink } from '@/components/ui/button'
import { EmptyState, PageHeader, Section } from '@/components/ui/display'
import { webClient } from '@/lib/supabase/server'
import { listFeed, viewer } from '@/services/posts'

export const metadata: Metadata = { title: 'المجتمع', description: 'أسئلة ومنشورات العملاء والصنايعية.' }

type Props = { searchParams: Promise<{ kind?: string; page?: string }> }

export default async function Community({ searchParams }: Props) {
  const q = await searchParams
  const kind = q.kind === 'question' || q.kind === 'post' ? q.kind : ''
  const page = Math.max(1, Math.min(500, Number(q.page) || 1))
  const supabase = await webClient()
  const [items, who] = await Promise.all([listFeed(supabase, 'community', { kind, page }), viewer(supabase)])
  return (
    <>
      <PageHeader title="المجتمع" lead="اسأل، وشارك خبرتك" />
      <Section>
        <div className="mx-auto max-w-xl space-y-4">
          <ButtonLink href={who === 'guest' ? '/login' : '/add/post'} className="w-full">اكتب سؤالًا أو منشورًا</ButtonLink>
          <FeedTabs path="/community" kind={kind} tabs={[['', 'الكل'], ['question', 'الأسئلة'], ['post', 'المنشورات']]} />
          {items.length === 0 ? (
            <EmptyState title="لا منشورات بعد">كن أول من يسأل.</EmptyState>
          ) : (
            <FeedList items={items} viewer={who} path="/community" kind={kind} page={page} />
          )}
        </div>
      </Section>
    </>
  )
}
