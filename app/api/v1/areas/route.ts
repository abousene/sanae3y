import { apiClient } from '@/lib/supabase/server'
import { listAreas } from '@/services/search'

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get('governorate')
  const { governorates, areas } = await listAreas(apiClient())
  const governorate = governorates.find((g) => g.slug === slug)
  if (!governorate) return Response.json({ error: { message: 'اختر محافظة صحيحة' } }, { status: 400 })
  return Response.json({ data: areas.filter((a) => a.governorate_id === governorate.id).map(({ id, name_ar }) => ({ id, name_ar })) })
}
