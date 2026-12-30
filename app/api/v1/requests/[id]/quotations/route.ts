import { submitQuotation } from '@/services/requests'
import { bearer, body, reply, unauthorized } from '../../bearer'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply(await submitQuotation(auth.client, (await params).id, await body(request)))
}
