import { apiClient } from '@/lib/supabase/server'
import { login, register, type Input } from '@/services/auth'

const error = (status: number, message: string) => Response.json({ error: { message } }, { status })

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  const body = (await request.json().catch(() => null)) as Input | null
  if (!body || typeof body !== 'object') return error(400, 'JSON غير صالح')
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  const client = apiClient()

  let result: Awaited<ReturnType<typeof login>>
  if (action === 'register') result = await register(client, body, ip)
  else if (action === 'login') result = await login(client, body, ip)
  else if (action === 'refresh') {
    const { data, error: e } = await client.auth.refreshSession({ refresh_token: String(body.refresh_token ?? '') })
    result = e || !data.session ? { error: 'الجلسة منتهية', status: 401 } : { session: data.session }
  } else return error(404, 'غير موجود')

  if ('error' in result) return error(result.status, result.error)
  const { access_token, refresh_token, expires_at } = result.session
  return Response.json({ data: { access_token, refresh_token, expires_at } }, { headers: { 'Cache-Control': 'no-store' } })
}
