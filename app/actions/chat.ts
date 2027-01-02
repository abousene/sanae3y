'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { pushLater } from '@/lib/push-later'
import { webClient } from '@/lib/supabase/server'
import * as chat from '@/services/chat'
import type { State } from './auth'

async function session() {
  pushLater()
  const client = await webClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  return { client, uid: user.id }
}

function done(result: { error?: string }, ok: string, path = '/messages'): State {
  if (result.error) return { error: result.error }
  revalidatePath(path, 'layout')
  return { ok }
}
const text = (data: FormData, key: string) => String(data.get(key) ?? '')

export async function startChatAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const result = await chat.startConversation(client, text(data, 'user'), text(data, 'request'))
  if (!result.id) return { error: result.error }
  redirect(`/messages/${result.id}`)
}

export async function sendAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await chat.sendMessage(client, text(data, 'conversation'), text(data, 'body')), '')
}

export async function chatPhotoAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await chat.sendPhoto(client, uid, text(data, 'request'), data.get('photo')), 'أُرسلت الصورة.')
}

export async function blockAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const block = text(data, 'block') === '1'
  return done(await chat.setBlock(client, text(data, 'conversation'), block), block ? 'تم الحظر.' : 'أُلغي الحظر.')
}

export async function readAllAction(_: State): Promise<State> {
  const { client } = await session()
  return done(await chat.markNotificationsRead(client), 'تم.', '/notifications')
}

export async function notificationSettingsAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await chat.saveNotificationSettings(client, data.getAll('category').map(String)), 'حُفظت الإعدادات.', '/notifications')
}
