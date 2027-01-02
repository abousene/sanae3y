'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { pushLater } from '@/lib/push-later'
import { webClient } from '@/lib/supabase/server'
import * as reviews from '@/services/reviews'
import type { State } from './auth'

async function session() {
  pushLater()
  const client = await webClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  return { client, uid: user.id }
}

function done(result: { error?: string }, ok: string): State {
  if (result.error) return { error: result.error }
  revalidatePath('/', 'layout')
  return { ok }
}
const text = (data: FormData, key: string) => String(data.get(key) ?? '')

export async function reviewAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await reviews.submitReview(client, text(data, 'request'), Object.fromEntries(data)), 'شكرًا، حُفظ تقييمك.')
}

export async function replyAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await reviews.replyReview(client, text(data, 'id'), text(data, 'reply')), 'نُشر ردك.')
}

export async function reportAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const result = await reviews.reportReview(client, text(data, 'id'), text(data, 'reason'))
  return result.error ? { error: result.error } : { ok: 'وصل بلاغك.' }
}

export async function favoriteAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const on = text(data, 'on') === '1'
  return done(await reviews.setFavorite(client, text(data, 'artisan'), on), on ? 'حُفظ.' : 'أُزيل.')
}

export async function verificationStartAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await reviews.startVerification(client, text(data, 'legal_name')), 'حُفظ الاسم. ارفع المستندات.')
}

export async function documentAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await reviews.addDocument(client, uid, text(data, 'request'), text(data, 'doc'), data.get('photo')), 'تم رفع المستند.')
}

export async function verificationSendAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await reviews.sendVerification(client, text(data, 'id')), 'أُرسل الطلب للمراجعة.')
}
