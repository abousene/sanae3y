import { apiClient } from '@/lib/supabase/server'
import { listReviews } from '@/services/reviews'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const page = Number(new URL(request.url).searchParams.get('page')) || 1
  return Response.json({ data: await listReviews(apiClient(), (await params).id, page) })
}
