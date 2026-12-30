import { submitReview } from '@/services/reviews'
import { bearer, body, reply, unauthorized } from '../../bearer'

/** { stars, quality, punctuality, behavior, value, comment? } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply(await submitReview(auth.client, (await params).id, await body(request)))
}
