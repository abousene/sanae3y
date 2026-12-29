import { mediaUrl } from '@/lib/media'
import { apiClient } from '@/lib/supabase/server'
import { getArtisan } from '@/services/artisan'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await getArtisan(apiClient(), (await params).id)
  if (!a) return Response.json({ error: { message: 'غير موجود' } }, { status: 404 })
  const { avatar_path, portfolio, ...rest } = a
  return Response.json(
    { data: { ...rest, avatar_url: avatar_path && mediaUrl(avatar_path), portfolio: portfolio.map((p) => ({ id: p.id, caption: p.caption, url: mediaUrl(p.image_path) })) } },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
