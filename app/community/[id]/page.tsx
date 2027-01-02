import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { commentAction, deleteCommentAction } from '@/app/actions/posts'
import { ActionForm } from '@/components/action-form'
import { PostCard, ReportForm } from '@/components/post-card'
import { ButtonLink } from '@/components/ui/button'
import { Section } from '@/components/ui/display'
import { Textarea } from '@/components/ui/field'
import { clockTime, dayLabel } from '@/lib/chat'
import { webClient } from '@/lib/supabase/server'
import { listComments, listFeed, viewer } from '@/services/posts'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const [post] = await listFeed(await webClient(), 'community', { id: (await params).id })
  if (!post) return {}
  const title = post.title ?? `${post.kind === 'question' ? 'سؤال' : 'منشور'} من ${post.author_name}`
  return { title, description: post.body.slice(0, 160), openGraph: { title, description: post.body.slice(0, 160) } }
}

export default async function Post({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await webClient()
  const [post] = await listFeed(supabase, 'community', { id: (await params).id })
  if (!post) notFound()
  const [comments, who] = await Promise.all([listComments(supabase, post.id), viewer(supabase)])
  return (
    <Section>
      <div className="mx-auto max-w-xl space-y-4">
        <Link href="/community" className="inline-block min-h-11 content-center font-semibold text-brand-700 underline">المجتمع</Link>
        <h1 className="sr-only">{post.title ?? 'منشور'}</h1>
        <PostCard item={post} viewer={who} full />
        <h2 className="text-xl font-extrabold">التعليقات ({comments.length})</h2>
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              {c.avatar
                ? <img src={c.avatar} alt="" className="size-10 shrink-0 rounded-full object-cover" />
                : <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 font-extrabold text-brand-700">{c.author_name.trim().charAt(0)}</span>}
              <div className="min-w-0 flex-1">
                <div className="rounded-2xl border border-brand-100 bg-white px-3 py-2">
                  <p className="font-bold">{c.author_name}</p>
                  <p className="whitespace-pre-line break-words">{c.body}</p>
                </div>
                <div className="flex items-center gap-4 px-2">
                  <span className="text-xs text-muted" suppressHydrationWarning>{dayLabel(c.created_at)} · {clockTime(c.created_at)}</span>
                  {c.can_delete && (
                    <details>
                      <summary className="min-h-11 cursor-pointer content-center text-sm text-danger">حذف</summary>
                      <ActionForm action={deleteCommentAction} submit="تأكيد الحذف"><input type="hidden" name="id" value={c.id} /></ActionForm>
                    </details>
                  )}
                  {!c.mine && who !== 'guest' && <ReportForm kind="comment" id={c.id} />}
                </div>
              </div>
            </li>
          ))}
        </ul>
        {who === 'guest' ? (
          <ButtonLink href="/login">سجّل الدخول للتعليق</ButtonLink>
        ) : (
          <ActionForm key={comments.length} action={commentAction} submit="تعليق">
            <input type="hidden" name="post" value={post.id} />
            <Textarea label="تعليقك" name="body" rows={2} maxLength={500} required />
          </ActionForm>
        )}
      </div>
    </Section>
  )
}
