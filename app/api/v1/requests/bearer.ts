import { pushLater } from '@/lib/push-later'
import { apiClient } from '@/lib/supabase/server'

/** عميل API برمز Bearer صالح، أو null. */
export async function bearer(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return null
  const client = apiClient(token)
  const { data: { user } } = await client.auth.getUser(token)
  if (!user) return null
  if (request.method !== 'GET') pushLater()
  return { client, uid: user.id }
}

export const unauthorized = () => Response.json({ error: { message: 'غير مصرح' } }, { status: 401 })
export const reply = (result: { error?: string }, data: unknown = { ok: true }) =>
  result.error ? Response.json({ error: { message: result.error } }, { status: 400 }) : Response.json({ data }, { headers: { 'Cache-Control': 'no-store' } })
export const body = async (request: Request) => ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
