import { isUuid } from '@/lib/profile'
import { webClient } from '@/lib/supabase/server'

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return new Response(null, { status: 404 })
  const client = await webClient()
  const { data, error } = await client.rpc('read_conversation', { p_conversation: id })
  const row = (data as { last_id: number; other_read: number }[] | null)?.[0]
  if (error || !row) return new Response(null, { status: 404 })
  return Response.json({ lastId: Number(row.last_id), otherRead: Number(row.other_read) }, { headers: { 'Cache-Control': 'no-store' } })
}
