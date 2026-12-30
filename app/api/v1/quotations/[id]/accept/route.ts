import { acceptQuotation } from '@/services/requests'
import { bearer, body, reply, unauthorized } from '../../../requests/bearer'

/** seen: قيمة updated_at للعرض كما رآه العميل. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await bearer(request)
  if (!auth) return unauthorized()
  const { seen } = await body(request)
  return reply(await acceptQuotation(auth.client, (await params).id, typeof seen === 'string' ? seen : ''))
}
