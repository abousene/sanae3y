'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { pushLater } from '@/lib/push-later'
import { webClient } from '@/lib/supabase/server'
import * as admin from '@/services/admin'
import { resolveContent } from '@/services/posts'
import type { State } from './auth'

export type Enrollment = { error?: string; factorId?: string; qr?: string; secret?: string; uri?: string }

async function session() {
  pushLater()
  const client = await webClient()
  if (!(await client.auth.getUser()).data.user) redirect('/login')
  if (!(await admin.myAdmin(client))) redirect('/')
  return client
}

export async function enrollAction(_: Enrollment): Promise<Enrollment> {
  const client = await session()
  if ((await client.rpc('prepare_admin_mfa')).error) return { error: 'تعذّر بدء الإعداد.' }
  const factors = await client.auth.mfa.listFactors()
  // محاولة إعداد سابقة لم تكتمل
  for (const f of factors.data?.all ?? []) if (f.status === 'unverified') await client.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp', issuer: 'Sanae3y', friendlyName: 'sanae3y' })
  if (error) return { error: 'تعذّر بدء الإعداد.' }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri }
}

export async function verifyMfaAction(_: State, data: FormData): Promise<State> {
  const client = await session()
  const code = String(data.get('code') ?? '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(code)) return { error: 'اكتب الرمز المكوّن من 6 أرقام.' }
  const { error } = await client.auth.mfa.challengeAndVerify({ factorId: String(data.get('factor') ?? ''), code })
  if (error) return { error: 'الرمز غير صحيح أو انتهت مدته.' }
  redirect('/admin')
}

function done(result: { error?: string }, ok = 'تم.'): State {
  if (result.error) return { error: result.error }
  revalidatePath('/admin', 'layout')
  return { ok }
}
const text = (data: FormData, key: string) => String(data.get(key) ?? '')

export async function userStatusAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_set_user_status', { p_id: text(data, 'id'), p_suspend: text(data, 'suspend') === '1', p_reason: text(data, 'reason') }))
}

export async function verificationDecisionAction(_: State, data: FormData): Promise<State> {
  return done(await admin.decideVerification(await session(), text(data, 'id'), text(data, 'decision'), text(data, 'note').trim()))
}

export async function resolveDisputeAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'resolve_dispute', { p_dispute: text(data, 'id'), p_resolution: text(data, 'resolution') }))
}

export async function complaintStatusAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_set_complaint', { p_id: text(data, 'id'), p_status: text(data, 'status') }))
}

export async function moderateReviewAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'moderate_review', { p_id: text(data, 'id'), p_hidden: text(data, 'hidden') === '1', p_note: text(data, 'note') }))
}

export async function moderateContentAction(_: State, data: FormData): Promise<State> {
  return done(await resolveContent(await session(), text(data, 'id'), text(data, 'remove') === '1'), 'حُفظ.')
}

export async function setAdminAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_set_admin', { p_phone: text(data, 'phone'), p_role: text(data, 'role'), p_active: text(data, 'active') === '1' }), 'حُفظ.')
}

const amount = (data: FormData, key: string) => (text(data, key).trim() === '' ? null : Number(text(data, key)))

export async function savePlanAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_save_plan', {
    p_code: text(data, 'code').trim(), p_name: text(data, 'name'), p_price_month: amount(data, 'price_month'), p_price_year: amount(data, 'price_year'),
    p_photo_limit: amount(data, 'photo_limit'), p_quote_limit: amount(data, 'quote_limit'),
    p_featured: data.has('featured'), p_active: data.has('active'),
  }), 'حُفظت الباقة.')
}

export async function billingAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_set_billing', { p_enabled: text(data, 'enabled') === '1' }))
}

export async function grantSubscriptionAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_grant_subscription', {
    p_phone: text(data, 'phone'), p_plan: text(data, 'plan'), p_period: text(data, 'period'), p_amount: amount(data, 'amount') ?? 0,
    p_method: text(data, 'method') || null, p_reference: text(data, 'reference').trim() || null,
  }), 'سُجّل الاشتراك.')
}

export async function cancelSubscriptionAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_cancel_subscription', { p_id: text(data, 'id'), p_reason: text(data, 'reason') }))
}

export async function refundAction(_: State, data: FormData): Promise<State> {
  return done(await admin.command(await session(), 'admin_refund_payment', { p_id: text(data, 'id'), p_reason: text(data, 'reason') }))
}
