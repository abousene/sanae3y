import { apiClient } from '@/lib/supabase/server'
import { getMe } from '@/services/auth'

export async function GET(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
  const me = token ? await getMe(apiClient(token), token) : null
  if (!me) return Response.json({ error: { message: 'غير مصرح' } }, { status: 401 })
  return Response.json({ data: me }, { headers: { 'Cache-Control': 'no-store' } })
}
