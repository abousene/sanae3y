import { createRequest, listRequests } from '@/services/requests'
import { bearer, body, reply, unauthorized } from './bearer'

export async function GET(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const mine = new URL(request.url).searchParams.get('scope') !== 'open'
  return reply({}, await listRequests(auth.client, mine ? { customer: auth.uid } : { open: true }))
}

export async function POST(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const result = await createRequest(auth.client, await body(request))
  return reply(result, { id: result.id })
}
