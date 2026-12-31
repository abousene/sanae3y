import type { SupabaseClient } from '@supabase/supabase-js'
import type { Filters } from '../lib/search'

export const PAGE_SIZE = 20

export type SearchRow = {
  user_id: string; full_name: string; governorate: string | null; area_name: string | null; profession: string; icon: string
  experience_years: number | null; available_now: boolean; emergency: boolean; accepts_requests: boolean
  avatar_path: string | null; min_price: number | null; distance_km: number | null; in_radius: boolean | null; total: number
  rating_avg: number | null; rating_count: number; is_verified: boolean; is_featured: boolean
}

export async function searchArtisans(client: SupabaseClient, f: Filters): Promise<SearchRow[]> {
  const { data, error } = await client.rpc('search_artisans', {
    p_profession: f.profession?.slug, p_subcategory: f.subcategory, p_governorate: f.governorate?.slug, p_area: f.area,
    p_lat: f.lat, p_lng: f.lng, p_max_km: f.maxKm, p_min_years: f.minYears, p_max_price: f.maxPrice,
    p_available: f.available, p_accepting: f.accepting, p_emergency: f.emergency, p_sort: f.sort || undefined, p_page: f.page, p_min_rating: f.minRating, p_verified: f.verified,
  })
  if (error) throw new Error('تعذّر البحث')
  return data as SearchRow[]
}

export async function listAreas(client: SupabaseClient) {
  const [areas, governorates] = await Promise.all([
    client.from('areas').select('id, name_ar, governorate_id').order('name_ar').limit(1000),
    client.from('governorates').select('id, slug, name_ar').order('id'),
  ])
  if (areas.error || governorates.error) throw new Error('تعذّر تحميل المناطق')
  return {
    governorates: governorates.data as { id: number; slug: string; name_ar: string }[],
    areas: areas.data as { id: number; name_ar: string; governorate_id: number }[],
  }
}
