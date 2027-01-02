import Link from 'next/link'
import { startChatAction } from '@/app/actions/chat'
import { deletePostAction, reportContentAction } from '@/app/actions/posts'
import { clockTime, dayLabel } from '@/lib/chat'
import { kindNames } from '@/lib/posts'
import { urgencies } from '@/lib/requests'
import type { FeedItem, Viewer } from '@/services/posts'
import { ActionForm } from './action-form'
import { Avatar } from './avatar'
import { ShareButton } from './share-button'
import { ButtonLink } from './ui/button'
import { Icon, type IconName } from './ui/icons'
import { Input } from './ui/field'

const tones = { request: 'bg-accent-400 text-ink', offer: 'bg-brand-700 text-white', question: 'bg-brand-100 text-brand-900', post: 'bg-brand-50 text-brand-900' }

const Chip = ({ icon, children }: { icon: IconName; children: React.ReactNode }) => (
  <li className="flex items-center gap-1 rounded-full bg-sand px-3 py-0.5 text-sm"><Icon name={icon} className="size-4 text-brand-700" />{children}</li>
)

export function ReportForm({ kind, id }: { kind: string; id: string }) {
  return (
    <details>
      <summary className="min-h-11 cursor-pointer content-center text-sm text-muted">إبلاغ</summary>
      <ActionForm action={reportContentAction} submit="إرسال البلاغ">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <Input label="سبب البلاغ" name="reason" minLength={5} maxLength={300} required />
      </ActionForm>
    </details>
  )
}

/** بطاقة منشور أو طلب أو خدمة. `full` تعرض النص كاملًا في صفحة المنشور. */
export function PostCard({ item: p, viewer, full = false }: { item: FeedItem; viewer: Viewer; full?: boolean }) {
  const community = p.kind === 'post' || p.kind === 'question'
  const name = p.is_artisan && p.kind !== 'request' ? <Link href={`/artisans/${p.author_id}`} className="hover:underline">{p.author_name}</Link> : p.author_name
  const place = [p.governorate, p.area].filter(Boolean).join('، ')
  return (
    <article className="overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-sm">
      <div className="space-y-3 p-4">
        <header className="flex items-center gap-3">
          <Avatar path={p.avatar_path} name={p.author_name} className="size-12 text-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{name}</p>
            <p className="text-xs text-muted" suppressHydrationWarning>{dayLabel(p.created_at)} · {clockTime(p.created_at)}</p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-0.5 text-xs font-bold ${tones[p.kind]}`}>{kindNames[p.kind]}</span>
        </header>
        {p.title && (
          <h3 className="text-lg font-extrabold leading-snug">
            {community && !full ? <Link href={`/community/${p.id}`} className="hover:underline">{p.title}</Link> : p.title}
          </h3>
        )}
        <p className={`whitespace-pre-line break-words ${full ? '' : 'line-clamp-3'}`}>{p.body}</p>
        {(p.profession || place || p.price || p.urgency) && (
          <ul className="flex flex-wrap gap-2">
            {p.profession && <Chip icon="briefcase">{p.profession}</Chip>}
            {place && <Chip icon="pin">{place}</Chip>}
            {p.price !== null && <Chip icon="money">{p.kind === 'offer' ? `يبدأ من ${p.price} ج.م` : `الميزانية ${p.price} ج.م`}</Chip>}
            {p.urgency && p.urgency !== 'normal' && <Chip icon="clock">{urgencies[p.urgency as keyof typeof urgencies]}</Chip>}
          </ul>
        )}
      </div>
      {p.image && <img src={p.image} alt={p.title ?? 'صورة المنشور'} loading="lazy" className={`w-full object-cover ${full ? 'max-h-[32rem]' : 'max-h-64'}`} />}
      <footer className="flex flex-wrap items-center gap-3 border-t border-brand-100 px-4 py-3">
        {community && !full && (
          <Link href={`/community/${p.id}`} className="flex min-h-11 items-center gap-2 font-semibold text-brand-700">
            <Icon name="chat" className="size-5" />{p.comments ? `${p.comments} تعليق` : 'أضف تعليقًا'}
          </Link>
        )}
        {p.kind === 'request' && p.mine && <ButtonLink href={`/requests/${p.id}`} variant="outline">متابعة طلبك</ButtonLink>}
        {p.kind === 'request' && p.can_quote && <ButtonLink href={`/requests/${p.id}`}>قدّم عرضك</ButtonLink>}
        {p.kind === 'request' && viewer === 'guest' && <ButtonLink href="/login" variant="outline">سجّل لتقديم عرض</ButtonLink>}
        {p.kind === 'offer' && !p.mine && viewer === 'customer' && (
          <ActionForm action={startChatAction} submit="مراسلة">
            <input type="hidden" name="user" value={p.author_id} />
          </ActionForm>
        )}
        {p.kind === 'offer' && viewer === 'guest' && <ButtonLink href="/login">سجّل للمراسلة</ButtonLink>}
        {p.kind === 'offer' && <Link href={`/artisans/${p.author_id}`} className="min-h-11 content-center font-semibold text-brand-700 underline">عرض الملف</Link>}
        <ShareButton path={`/${community ? 'community' : 'services'}/${p.id}`} text={`${kindNames[p.kind]} على صنايعي: ${p.title ?? p.body.slice(0, 80)}`} />
        <div className="ms-auto">
          {p.mine && p.kind !== 'request' && (
            <details>
              <summary className="min-h-11 cursor-pointer content-center text-sm text-danger">حذف</summary>
              <ActionForm action={deletePostAction} submit="تأكيد الحذف">
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="back" value={community ? 'community' : 'services'} />
              </ActionForm>
            </details>
          )}
          {!p.mine && viewer !== 'guest' && <ReportForm kind={p.kind} id={p.id} />}
        </div>
      </footer>
    </article>
  )
}
