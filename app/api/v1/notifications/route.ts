import { listNotifications, markNotificationsRead } from '@/services/chat'
import { bearer, reply, unauthorized } from '../requests/bearer'

export async function GET(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply({}, await listNotifications(auth.client))
}

/** تعليم الكل كمقروء */
export async function POST(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply(await markNotificationsRead(auth.client))
}
