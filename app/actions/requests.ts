'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { pushLater } from '@/lib/push-later'
import { webClient } from '@/lib/supabase/server'
import * as requests from '@/services/requests'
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
  revalidatePath('/requests', 'layout')
  return { ok }
}
const text = (data: FormData, key: string) => String(data.get(key) ?? '')

export async function createRequestAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const result = await requests.createRequest(client, Object.fromEntries(data))
  if (!result.id) return { error: result.error }
  const voice = data.get('voice')
  let failed = false
  if (voice instanceof File && voice.size) {
    const { data: { user } } = await client.auth.getUser()
    failed = Boolean((await requests.addRequestVoice(client, user!.id, result.id, voice)).error)
  }
  redirect(`/requests/${result.id}${failed ? '?voice=failed' : ''}`)
}

export async function visibilityAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const show = text(data, 'show') === '1'
  return done(await requests.setRequestPublic(client, text(data, 'id'), show), show ? 'ظهر الطلب في الصفحة الرئيسية.' : 'أُخفي الطلب من الصفحة الرئيسية.')
}

export async function publishAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.publishRequest(client, text(data, 'id')), 'نُشر الطلب.')
}

export async function cancelAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.cancelRequest(client, text(data, 'id'), text(data, 'reason')), 'أُلغي الطلب.')
}

export async function quoteAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.submitQuotation(client, text(data, 'request'), Object.fromEntries(data)), 'تم إرسال العرض.')
}

export async function withdrawAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.withdrawQuotation(client, text(data, 'id')), 'سُحب العرض.')
}

export async function acceptAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.acceptQuotation(client, text(data, 'id'), text(data, 'seen')), 'تم قبول العرض.')
}

export async function rejectAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.rejectQuotation(client, text(data, 'id')), 'رُفض العرض.')
}

export async function requestPhotoAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await requests.addRequestPhoto(client, uid, text(data, 'request'), data.get('photo')), 'تم رفع الصورة.')
}

export async function voiceAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await requests.addRequestVoice(client, uid, text(data, 'request'), data.get('voice')), 'أُضيفت الرسالة الصوتية.')
}

export async function stepAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.advanceRequest(client, text(data, 'id'), text(data, 'step'), data.get('date')), 'تم.')
}

export async function disputeAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.openDispute(client, text(data, 'id'), Object.fromEntries(data)), 'فُتح النزاع.')
}

export async function noteAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.addDisputeNote(client, text(data, 'dispute'), text(data, 'note')), 'أُضيف الرد.')
}

export async function withdrawDisputeAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  return done(await requests.withdrawDispute(client, text(data, 'dispute')), 'سُحب النزاع.')
}

export async function evidenceAction(_: State, data: FormData): Promise<State> {
  const { client, uid } = await session()
  return done(await requests.addEvidence(client, uid, text(data, 'request'), data.get('photo')), 'أُضيف الدليل.')
}

export async function complaintAction(_: State, data: FormData): Promise<State> {
  const { client } = await session()
  const result = await requests.fileComplaint(client, text(data, 'target'), Object.fromEntries(data))
  return result.error ? { error: result.error } : { ok: 'وصل بلاغك وستراجعه الإدارة.' }
}
