'use server'

import { cookies } from 'next/headers'
import { webClient } from '@/lib/supabase/server'
import { isPushEndpoint } from '@/lib/webpush'

const COOKIE = 'push-device'

export async function subscribePushAction(endpoint: string): Promise<{ error?: string }> {
  if (typeof endpoint !== 'string' || !isPushEndpoint(endpoint)) return { error: 'متصفحك غير مدعوم للإشعارات.' }
  const { error } = await (await webClient()).rpc('save_push', { p_endpoint: endpoint })
  if (error) return { error: 'تعذّر تفعيل الإشعارات.' }
  ;(await cookies()).set(COOKIE, endpoint, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 31_536_000 })
  return {}
}

export async function unsubscribePushAction(): Promise<void> {
  const jar = await cookies()
  const endpoint = jar.get(COOKIE)?.value
  if (!endpoint) return
  await (await webClient()).rpc('remove_push', { p_endpoint: endpoint })
  jar.delete(COOKIE)
}
