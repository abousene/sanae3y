import { getChat, sendMessage } from '@/services/chat'
import { bearer, body, reply, unauthorized } from '../../../requests/bearer'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const before = Number(new URL(request.url).searchParams.get('before')) || undefined
  const chat = await getChat(auth.client, (await params).id, before)
  return chat ? reply({}, chat) : reply({ error: 'المحادثة غير متاحة.' })
}

export async function POST(request: Request, { params }: Context) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply(await sendMessage(auth.client, (await params).id, String((await body(request)).body ?? '')))
}
