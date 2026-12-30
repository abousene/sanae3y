import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { blockAction, sendAction } from '@/app/actions/chat'
import { ActionForm } from '@/components/action-form'
import { LiveMessages } from '@/components/live-messages'
import { PhotoForm } from '@/components/photo-form'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { Textarea } from '@/components/ui/field'
import { webClient } from '@/lib/supabase/server'
import { getChat } from '@/services/chat'

export const metadata: Metadata = { title: 'محادثة', robots: { index: false } }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> }

export default async function Chat({ params, searchParams }: Props) {
  const supabase = await webClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const before = Number((await searchParams).before) || undefined
  const chat = await getChat(supabase, (await params).id, before)
  if (!chat) notFound()
  const { conversation: c, messages, older } = chat
  const myLast = messages.findLast((m) => m.sender_id === user.id)?.id ?? 0

  return (
    <>
      <PageHeader title={c.other_name} />
      <Section>
        <div className="max-w-xl space-y-4">
          <p className="flex flex-wrap gap-4 font-semibold text-brand-700">
            <Link className="underline" href="/messages">كل الرسائل</Link>
            {c.request_id && <Link className="underline" href={`/requests/${c.request_id}`}>الطلب المرتبط</Link>}
          </p>
          {older && <Link className="block text-center font-semibold underline" href={`?before=${messages[0].id}`}>رسائل أقدم</Link>}
          {before && <Link className="block text-center font-semibold underline" href={`/messages/${c.id}`}>العودة لأحدث الرسائل</Link>}
          <LiveMessages key={before ?? 'latest'} id={c.id} me={user.id} otherName={c.other_name} initial={messages} otherRead={Number(c.other_read)} live={!before} />

          {c.blocked ? (
            <Alert tone="warning">المراسلة محظورة.</Alert>
          ) : (
            <>
              <ActionForm key={myLast} action={sendAction} submit="إرسال">
                <input type="hidden" name="conversation" value={c.id} />
                <Textarea label="رسالتك" name="body" rows={2} maxLength={1000} required />
              </ActionForm>
              <details>
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">إرسال صورة</summary>
                <PhotoForm kind="chat" request={c.id} label="صورة للمحادثة" submit="إرسال الصورة" />
              </details>
            </>
          )}

          {(!c.blocked || c.blocked_by_me) && (
            <details>
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-danger">{c.blocked_by_me ? 'إلغاء الحظر' : 'حظر هذا المستخدم'}</summary>
              <ActionForm action={blockAction} submit={c.blocked_by_me ? 'تأكيد إلغاء الحظر' : 'تأكيد الحظر'}>
                <input type="hidden" name="conversation" value={c.id} />
                <input type="hidden" name="block" value={c.blocked_by_me ? '0' : '1'} />
              </ActionForm>
            </details>
          )}
        </div>
      </Section>
    </>
  )
}
