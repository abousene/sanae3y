import { advanceRequest, cancelRequest, openDispute } from '@/services/requests'
import { bearer, body, reply, unauthorized } from '../../bearer'

/** action: confirm | schedule | start | complete | close | cancel | dispute */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const { id } = await params
  const input = await body(request)
  const action = String(input.action ?? '')
  if (action === 'cancel') return reply(await cancelRequest(auth.client, id, String(input.reason ?? '')))
  if (action === 'dispute') return reply(await openDispute(auth.client, id, input))
  return reply(await advanceRequest(auth.client, id, action, input.date))
}
