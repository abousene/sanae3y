import { listFavorites, setFavorite } from '@/services/reviews'
import { bearer, body, reply, unauthorized } from '../requests/bearer'

export async function GET(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  return reply({}, await listFavorites(auth.client))
}

/** { artisan_id, on } */
export async function POST(request: Request) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const input = await body(request)
  return reply(await setFavorite(auth.client, String(input.artisan_id ?? ''), input.on === true))
}
