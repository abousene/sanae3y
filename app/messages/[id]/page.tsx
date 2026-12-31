import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { blockAction } from '@/app/actions/chat'
import { ActionForm } from '@/components/action-form'
import { Avatar } from '@/components/avatar'
import { ChatComposer } from '@/components/chat-composer'
import { LiveMessages } from '@/components/live-messages'
import { PhotoForm } from '@/components/photo-form'
import { Alert } from '@/components/ui/display'
import { Icon } from '@/components/ui/icons'
import { webClient } from '@/lib/supabase/server'
import { avatarsFor, getChat } from '@/services/chat'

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
  const avatar = (await avatarsFor(supabase, [c.other_id])).get(c.other_id) ?? null
  const pill = 'mx-auto block w-fit rounded-full border border-brand-100 bg-white px-4 py-1.5 text-sm font-semibold text-brand-700'

  return (
    <div className="mx-auto w-full max-w-2xl px-4">
      <div className="sticky top-16 z-10 -mx-4 flex items-center gap-2 border-b border-brand-100 bg-white px-2 py-2 md:mx-0 md:rounded-b-2xl md:border-x">
        <Link href="/messages" aria-label="كل الرسائل" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-brand-50">
          <Icon name="back" />
        </Link>
        <Avatar path={avatar} name={c.other_name} className="size-11 text-lg" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold leading-tight">{c.other_name}</h1>
          {c.request_id && <Link className="block text-sm font-semibold text-brand-700 underline" href={`/requests/${c.request_id}`}>الطلب المرتبط</Link>}
        </div>
        {(!c.blocked || c.blocked_by_me) && (
          <details className="relative">
            <summary aria-label="خيارات المحادثة" className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full hover:bg-brand-50 [&::-webkit-details-marker]:hidden">
              <Icon name="more" />
            </summary>
            <div className="absolute end-0 top-full mt-2 w-64 space-y-2 rounded-2xl border border-brand-100 bg-white p-3 shadow-lg">
              <p className="font-semibold text-danger">{c.blocked_by_me ? 'إلغاء الحظر' : 'حظر هذا المستخدم'}</p>
              <p className="text-sm text-muted">{c.blocked_by_me ? 'ستعود المراسلة بينكما.' : 'لن يستطيع أي منكما مراسلة الآخر.'}</p>
              <ActionForm action={blockAction} submit={c.blocked_by_me ? 'تأكيد إلغاء الحظر' : 'تأكيد الحظر'}>
                <input type="hidden" name="conversation" value={c.id} />
                <input type="hidden" name="block" value={c.blocked_by_me ? '0' : '1'} />
              </ActionForm>
            </div>
          </details>
        )}
      </div>

      <div className="min-h-[50dvh] space-y-3 py-4">
        {older && <Link className={pill} href={`?before=${messages[0].id}`}>رسائل أقدم</Link>}
        {before && <Link className={pill} href={`/messages/${c.id}`}>العودة لأحدث الرسائل</Link>}
        <LiveMessages key={before ?? 'latest'} id={c.id} me={user.id} otherName={c.other_name} initial={messages} otherRead={Number(c.other_read)} live={!before} />
      </div>

      {c.blocked ? (
        <div className="pb-4"><Alert tone="warning">المراسلة محظورة.</Alert></div>
      ) : (
        <ChatComposer conversation={c.id} photo={<PhotoForm kind="chat" request={c.id} label="صورة للمحادثة" submit="إرسال الصورة" />} />
      )}
    </div>
  )
}
