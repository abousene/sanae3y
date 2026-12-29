import { apiClient } from '@/lib/supabase/server'
import { saveDetails } from '@/services/artisan'

/** يستبدل بيانات الملف المهني كاملة. */
export async function PUT(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  const client = apiClient(token)
  const user = token ? (await client.auth.getUser(token)).data.user : null
  if (!user) return Response.json({ error: { message: 'غير مصرح' } }, { status: 401 })
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return Response.json({ error: { message: 'بيانات غير صحيحة' } }, { status: 400 })
  const { error } = await saveDetails(client, user.id, body)
  return error ? Response.json({ error: { message: error } }, { status: 400 }) : Response.json({ data: { saved: true } })
}
