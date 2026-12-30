import { parseSearch } from '@/lib/search'
import { mediaUrl } from '@/lib/media'
import { apiClient } from '@/lib/supabase/server'
import { searchArtisans } from '@/services/search'

export async function GET(request: Request) {
  const rows = await searchArtisans(apiClient(), parseSearch(Object.fromEntries(new URL(request.url).searchParams)))
  return Response.json(
    { data: rows.map(({ total, avatar_path, ...r }) => ({ ...r, avatar_url: avatar_path && mediaUrl(avatar_path) })), total: Number(rows[0]?.total ?? 0) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
