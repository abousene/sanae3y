import { listConversations, startConversation } from '@/services/chat'
import { bearer, body, reply, unauthorized } from '../requests/bearer'

export async function GET(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply({}, await listConversations(auth.client))
}

/** { user_id, request_id? } */
export async function POST(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const input = await body(request)
  const result = await startConversation(auth.client, String(input.user_id ?? ''), String(input.request_id ?? ''))
  return reply(result, { id: result.id })
}
