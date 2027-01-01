import type { SupabaseClient } from '@supabase/supabase-js'
import { notificationCategories } from '../lib/chat'
import { isUuid } from '../lib/profile'
import { addPrivatePhoto, fail } from './requests'

export const PAGE_SIZE = 30
const gone = { error: 'المحادثة غير متاحة.' }

export type Conversation = {
  id: string; other_id: string; other_name: string; request_id: string | null; other_read: number
  last_body: string | null; last_at: string | null; unread: number; blocked_by_me: boolean; blocked: boolean
}
export type Message = { id: number; sender_id: string; body: string | null; image: string | null; created_at: string }
export type Notice = { id: number; type: string; request_id: string | null; conversation_id: string | null; post_id: string | null; read_at: string | null; created_at: string }

export async function listConversations(client: SupabaseClient, id?: string) {
  const { data, error } = await client.rpc('my_conversations', { p_id: id ?? null })
  if (error) throw new Error('تعذّر تحميل المحادثات')
  return data as Conversation[]
}

/** صور الصنايعية الشخصية المنشورة؛ من لا صورة له يظهر أول حرف من اسمه. */
export async function avatarsFor(client: SupabaseClient, ids: string[]) {
  if (!ids.length) return new Map<string, string>()
  const { data } = await client.from('artisan_profiles').select('user_id, avatar_path').in('user_id', ids)
  return new Map((data ?? []).flatMap((a) => (a.avatar_path ? [[a.user_id as string, a.avatar_path as string] as const] : [])))
}

/** أحدث 30 رسالة، أو التي قبل `before`. */
export async function getChat(client: SupabaseClient, id: string, before?: number) {
  if (!isUuid(id)) return null
  const [conversation] = await listConversations(client, id)
  if (!conversation) return null
  let query = client.from('messages').select('id, sender_id, body, image_path, created_at').eq('conversation_id', id)
    .order('id', { ascending: false }).limit(PAGE_SIZE + 1)
  if (before && Number.isSafeInteger(before)) query = query.lt('id', before)
  const { data, error } = await query
  if (error) throw new Error('تعذّر تحميل الرسائل')
  const page = data.slice(0, PAGE_SIZE).reverse()
  const paths = page.flatMap((m) => (m.image_path ? [m.image_path as string] : []))
  const links = paths.length ? await client.storage.from('chat-media').createSignedUrls(paths, 3600) : null
  const messages: Message[] = page.map(({ image_path, ...m }) => ({
    ...(m as Omit<Message, 'image'>),
    image: links?.data?.find((l) => l.path === image_path)?.signedUrl ?? null,
  }))
  return { conversation, messages, older: data.length > PAGE_SIZE }
}

export async function startConversation(client: SupabaseClient, other: string, request: string): Promise<{ error?: string; id?: string }> {
  if (!isUuid(other)) return gone
  const { data, error } = await client.rpc('start_conversation', { p_other: other, p_request: isUuid(request) ? request : null })
  return error ? fail(error.message) : { id: data as string }
}

export async function sendMessage(client: SupabaseClient, id: string, text: string) {
  const body = text.trim()
  if (!isUuid(id)) return gone
  if (!body || body.length > 1000) return { error: 'اكتب رسالة (حتى 1000 حرف).' }
  const { error } = await client.rpc('send_message', { p_conversation: id, p_body: body })
  return error ? fail(error.message) : {}
}

export const sendPhoto = (client: SupabaseClient, uid: string, id: string, file: unknown) =>
  addPrivatePhoto(client, uid, id, file, 'chat-media', 'send_message')

export async function setBlock(client: SupabaseClient, id: string, block: boolean) {
  if (!isUuid(id)) return gone
  const { error } = await client.rpc('set_block', { p_conversation: id, p_block: block })
  return error ? fail(error.message) : {}
}

export async function unreadCounts(client: SupabaseClient) {
  const { data } = await client.rpc('unread_counts')
  const row = (data as { messages: number; notifications: number }[] | null)?.[0]
  return { messages: Number(row?.messages ?? 0), notifications: Number(row?.notifications ?? 0) }
}

export async function listNotifications(client: SupabaseClient) {
  const [notices, mutes] = await Promise.all([
    client.from('notifications').select('id, type, request_id, conversation_id, post_id, read_at, created_at').order('created_at', { ascending: false }).limit(50),
    client.from('notification_mutes').select('category'),
  ])
  if (notices.error || mutes.error) throw new Error('تعذّر تحميل الإشعارات')
  return { notices: notices.data as Notice[], muted: mutes.data.map((m) => m.category as string) }
}

export async function markNotificationsRead(client: SupabaseClient) {
  const { error } = await client.rpc('mark_notifications_read')
  return error ? fail(error.message) : {}
}

/** `enabled` هي الأنواع المفعّلة؛ الباقي يُوقف. */
export async function saveNotificationSettings(client: SupabaseClient, enabled: string[]) {
  const muted = Object.keys(notificationCategories).filter((c) => !enabled.includes(c))
  const { error } = await client.rpc('set_notification_mutes', { p_muted: muted })
  return error ? fail(error.message) : {}
}
