'use server'

import { unsubscribePushAction } from './push'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { webClient } from '@/lib/supabase/server'
import * as auth from '@/services/auth'

export type State = { error?: string; ok?: string }

const ip = async () => (await headers()).get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
const input = (data: FormData) => Object.fromEntries(data.entries())

export async function registerAction(_: State, data: FormData): Promise<State> {
  const result = await auth.register(await webClient(), input(data), await ip())
  if ('error' in result) return { error: result.error }
  redirect('/account')
}

export async function loginAction(_: State, data: FormData): Promise<State> {
  const result = await auth.login(await webClient(), input(data), await ip())
  if ('error' in result) return { error: result.error }
  redirect('/account')
}

export async function logoutAction(data: FormData) {
  // يتوقف هذا الجهاز عن استقبال إشعارات الحساب
  await unsubscribePushAction()
  const supabase = await webClient()
  await supabase.auth.signOut({ scope: data.get('scope') === 'global' ? 'global' : 'local' })
  redirect('/login')
}

export async function profileAction(_: State, data: FormData): Promise<State> {
  const { error } = await auth.updateProfile(await webClient(), input(data))
  return error ? { error } : { ok: 'تم الحفظ.' }
}

export async function passwordAction(_: State, data: FormData): Promise<State> {
  const { error } = await auth.changePassword(await webClient(), input(data), await ip())
  return error ? { error } : { ok: 'تم تغيير كلمة المرور.' }
}

export async function deletionAction(): Promise<State> {
  const supabase = await webClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { error } = await supabase.from('account_deletion_requests').insert({ user_id: user.id })
  // 23505: يوجد طلب مفتوح بالفعل
  if (error && error.code !== '23505') return { error: 'تعذّر تسجيل الطلب.' }
  return { ok: 'سُجّل طلب حذف الحساب وستراجعه الإدارة.' }
}
