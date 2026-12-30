import { getRequest } from '@/services/requests'
import { bearer, reply, unauthorized } from '../bearer'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const found = await getRequest(auth.client, (await params).id)
  return found ? reply({}, found) : Response.json({ error: { message: 'غير موجود' } }, { status: 404 })
}
