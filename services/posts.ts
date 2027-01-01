import type { SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { mediaUrl } from '../lib/media'
import { hasPhone, NO_PHONE, type Kind } from '../lib/posts'
import { isCleanJpeg, isUuid, MAX_IMAGE_BYTES } from '../lib/profile'

const BUCKET = 'post-media'
export const POSTS_PER_PAGE = 10
type Result = { error?: string }

export type FeedItem = {
  kind: Kind; id: string; author_id: string; author_name: string; avatar_path: string | null; is_artisan: boolean
  title: string | null; body: string; image: string | null; profession: string | null; profession_slug: string | null
  governorate: string | null; area: string | null; price: number | null; urgency: string | null; preferred_date: string | null
  created_at: string; comments: number; mine: boolean; can_quote: boolean; total: number
}
export type Comment = { id: string; author_id: string; author_name: string; avatar: string | null; body: string; created_at: string; mine: boolean; can_delete: boolean }
export type Viewer = 'guest' | 'customer' | 'artisan'

const errors: [string, string][] = [
  ['phone_not_allowed', NO_PHONE],
  ['post_limit', 'وصلت لحد المنشورات اليومي. حاول غدًا.'],
  ['too_fast', 'محاولات كثيرة. انتظر قليلًا.'],
  ['artisan_unpublished', 'انشر ملفك المهني أولًا (حسابي ← الملف المهني) ثم أضف خدمتك.'],
  ['not_allowed', 'غير مسموح لحسابك بهذا الإجراء.'],
  ['not_found', 'المحتوى غير متاح.'],
]
const fail = (message: string): Result => ({ error: errors.find(([code]) => message.includes(code))?.[1] ?? 'راجع البيانات المدخلة وأطوالها.' })
const imageUrl = (path: string) => `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`

export async function viewer(client: SupabaseClient): Promise<Viewer> {
  const { data: { user } } = await client.auth.getUser()
  if (!user) return 'guest'
  const { data } = await client.from('profiles').select('role').eq('id', user.id).maybeSingle()
  return data?.role === 'artisan' ? 'artisan' : 'customer'
}

export async function listFeed(client: SupabaseClient, scope: 'services' | 'community', options: { kind?: string; id?: string; page?: number; limit?: number } = {}) {
  if (options.id && !isUuid(options.id)) return []
  const { data, error } = await client.rpc('feed', {
    p_scope: scope, p_kind: options.kind ?? null, p_id: options.id ?? null, p_page: options.page ?? 1, p_limit: options.limit ?? POSTS_PER_PAGE,
  })
  if (error) throw new Error('تعذّر تحميل المنشورات')
  return (data as (Omit<FeedItem, 'image'> & { image_path: string | null })[]).map(({ image_path, ...p }) => ({
    ...p, comments: Number(p.comments), total: Number(p.total), price: p.price === null ? null : Number(p.price),
    avatar_path: p.avatar_path, image: image_path ? imageUrl(image_path) : null,
  })) as FeedItem[]
}

export async function listComments(client: SupabaseClient, post: string) {
  const { data, error } = await client.rpc('post_comments_list', { p_post: post })
  if (error) throw new Error('تعذّر تحميل التعليقات')
  return (data as (Omit<Comment, 'avatar'> & { avatar_path: string | null })[]).map(({ avatar_path, ...c }) => ({ ...c, avatar: avatar_path ? mediaUrl(avatar_path) : null })) as Comment[]
}

export async function createPost(client: SupabaseClient, uid: string, input: Record<string, unknown>, file: unknown): Promise<Result & { id?: string }> {
  const str = (key: string) => String(input[key] ?? '').trim()
  const kind = str('kind')
  const title = str('title')
  const body = str('body')
  if (kind === 'offer' && (title.length < 5 || body.length < 10)) return { error: 'اكتب عنوانًا (5 أحرف) ووصفًا (10 أحرف) على الأقل.' }
  if (title && title.length < 5) return { error: 'العنوان 5 أحرف على الأقل، أو اتركه فارغًا.' }
  if (body.length < 2 || body.length > 2000 || title.length > 100) return { error: 'راجع البيانات المدخلة وأطوالها.' }
  if (hasPhone(title) || hasPhone(body)) return { error: NO_PHONE }

  let path: string | null = null
  if (file instanceof File && file.size) {
    if (file.size > MAX_IMAGE_BYTES) return { error: 'الصورة أكبر من المسموح.' }
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isCleanJpeg(bytes)) return { error: 'ملف الصورة غير مقبول.' }
    path = `${uid}/${randomUUID()}.jpg`
    const uploaded = await client.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg' })
    if (uploaded.error) return { error: 'تعذّر رفع الصورة.' }
  }
  const { data, error } = await client.rpc('create_post', {
    p_kind: kind, p_body: body, p_title: title || null, p_profession: str('profession') || null,
    p_governorate: str('governorate') || null, p_price: str('price') ? Number(str('price')) : null, p_image: path,
  })
  if (error) {
    if (path) await client.storage.from(BUCKET).remove([path])
    return fail(error.message)
  }
  return { id: data as string }
}

export async function deletePost(client: SupabaseClient, id: string): Promise<Result> {
  if (!isUuid(id)) return fail('not_found')
  const { data, error } = await client.rpc('delete_post', { p_id: id })
  if (error) return fail(error.message)
  if (data) await client.storage.from(BUCKET).remove([data as string])
  return {}
}

async function call(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Result> {
  const { error } = await client.rpc(fn, args)
  return error ? fail(error.message) : {}
}

export async function addComment(client: SupabaseClient, post: string, text: string) {
  const body = text.trim()
  if (!isUuid(post)) return fail('not_found')
  if (!body || body.length > 500) return { error: 'اكتب تعليقًا (حتى 500 حرف).' }
  if (hasPhone(body)) return { error: NO_PHONE }
  return call(client, 'add_comment', { p_post: post, p_body: body })
}
export const deleteComment = async (client: SupabaseClient, id: string) => (isUuid(id) ? call(client, 'delete_comment', { p_id: id }) : fail('not_found'))

export async function reportContent(client: SupabaseClient, kind: string, id: string, reason: string) {
  if (!isUuid(id)) return fail('not_found')
  if (reason.trim().length < 5 || reason.length > 300) return { error: 'اكتب سبب البلاغ (5 أحرف على الأقل).' }
  return call(client, 'report_content', { p_kind: kind === 'offer' || kind === 'question' ? 'post' : kind, p_id: id, p_reason: reason })
}

export async function resolveContent(client: SupabaseClient, report: string, remove: boolean): Promise<Result> {
  if (!isUuid(report)) return fail('not_found')
  const { data, error } = await client.rpc('admin_resolve_content', { p_report: report, p_remove: remove })
  if (error) return fail(error.message)
  if (data) await client.storage.from(BUCKET).remove([data as string])
  return {}
}
