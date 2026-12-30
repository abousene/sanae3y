import { isUuid } from '@/lib/profile'
import { webClient } from '@/lib/supabase/server'
import { getChat } from '@/services/chat'

/** يعلّم المحادثة مقروءة، ويعيد الرسائل فقط إذا تغيّر شيء عما عند المتصفح (`last`, `read`). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return new Response(null, { status: 404 })
  const client = await webClient()
  const { data, error } = await client.rpc('read_conversation', { p_conversation: id })
  const row = (data as { last_id: number; other_read: number }[] | null)?.[0]
  if (error || !row) return new Response(null, { status: 404 })
  const query = new URL(request.url).searchParams
  const otherRead = Number(row.other_read)
  const changed = Number(row.last_id) !== Number(query.get('last')) || otherRead !== Number(query.get('read'))
  const messages = changed ? (await getChat(client, id))?.messages : undefined
  return Response.json({ otherRead, messages }, { headers: { 'Cache-Control': 'no-store' } })
}
