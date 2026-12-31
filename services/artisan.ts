import type { SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { BUCKET } from '../lib/media'
import { isCleanJpeg, isPriceType, isUuid, MAX_IMAGE_BYTES, MAX_SERVICES, takesPrice, type PriceType } from '../lib/profile'

type Result = { error?: string; status?: number }
type Input = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const list = (v: unknown) => (Array.isArray(v) ? v : v === undefined ? [] : [v])
const flag = (v: unknown) => v === true || v === 'on' || v === 'true'
const failed: Result = { error: 'تعذّر الحفظ. حاول مرة أخرى.' }

const columns = 'user_id, primary_profession_id, area_name, bio, experience_years, accepts_requests, available_now, emergency, work_days, work_from, work_to, is_published, avatar_path, rating_avg, rating_count, is_verified'

/** ملف صنايعي كما تسمح به RLS: المنشور للجميع، وغير المنشور لصاحبه فقط. */
export async function getArtisan(client: SupabaseClient, id: string) {
  if (!isUuid(id)) return null
  const artisan = await client.from('artisan_profiles').select(columns).eq('user_id', id).maybeSingle()
  if (artisan.error) throw new Error('تعذّر تحميل الملف')
  if (!artisan.data) return null
  const a = artisan.data
  const [profile, profession, chosen, services, portfolio] = await Promise.all([
    client.from('profiles').select('full_name, governorate_id').eq('id', id).maybeSingle(),
    client.from('professions').select('slug, name_ar').eq('id', a.primary_profession_id).maybeSingle(),
    client.from('artisan_subcategories').select('subcategory_id').eq('artisan_id', id),
    client.from('artisan_services').select('id, name, description, price_type, price').eq('artisan_id', id).order('created_at'),
    client.from('portfolio_items').select('id, image_path, caption').eq('artisan_id', id).order('sort_order').order('created_at'),
  ])
  if (profile.error || profession.error || chosen.error || services.error || portfolio.error) throw new Error('تعذّر تحميل الملف')
  if (!profile.data) return null
  const subcategoryIds: number[] = chosen.data.map((r) => r.subcategory_id)
  const [areaIds, extraIds] = await Promise.all([
    client.from('artisan_areas').select('area_id').eq('artisan_id', id),
    client.from('artisan_governorates').select('governorate_id').eq('artisan_id', id),
  ])
  if (areaIds.error || extraIds.error) throw new Error('تعذّر تحميل الملف')
  const [areas, extra] = await Promise.all([
    client.from('areas').select('id, name_ar').in('id', areaIds.data.map((r) => r.area_id)).order('name_ar'),
    client.from('governorates').select('id, name_ar').in('id', extraIds.data.map((r) => r.governorate_id)).order('id'),
  ])
  if (areas.error || extra.error) throw new Error('تعذّر تحميل الملف')
  const [subcategories, governorate] = await Promise.all([
    client.from('profession_subcategories').select('id, name_ar').in('id', subcategoryIds).order('sort_order'),
    client.from('governorates').select('name_ar').eq('id', profile.data.governorate_id ?? 0).maybeSingle(),
  ])
  if (subcategories.error || governorate.error) throw new Error('تعذّر تحميل الملف')
  return {
    ...a,
    full_name: profile.data.full_name as string,
    governorate: (governorate.data?.name_ar ?? null) as string | null,
    profession: profession.data,
    subcategories: subcategories.data,
    governorate_id: profile.data.governorate_id as number | null,
    areas: areas.data,
    extra_governorates: extra.data,
    services: services.data.map((s) => ({ ...s, price_type: s.price_type as PriceType, price: s.price === null ? null : Number(s.price) })),
    portfolio: portfolio.data,
  }
}

export async function listByProfession(client: SupabaseClient, professionId: number) {
  const artisans = await client.from('artisan_profiles').select('user_id, area_name, experience_years, available_now, avatar_path')
    .eq('primary_profession_id', professionId).eq('is_published', true).order('created_at', { ascending: false }).limit(50)
  if (artisans.error) throw new Error('تعذّر تحميل القائمة')
  const names = await client.from('profiles').select('id, full_name, governorate_id').in('id', artisans.data.map((a) => a.user_id))
  const governorates = await client.from('governorates').select('id, name_ar')
  if (names.error || governorates.error) throw new Error('تعذّر تحميل القائمة')
  return artisans.data.flatMap((a) => {
    const p = names.data.find((n) => n.id === a.user_id)
    return p ? [{ ...a, full_name: p.full_name as string, governorate: governorates.data.find((g) => g.id === p.governorate_id)?.name_ar as string | undefined }] : []
  })
}

export async function listLatest(client: SupabaseClient, limit: number) {
  const artisans = await client.from('artisan_profiles').select('user_id, area_name, available_now, avatar_path, primary_profession_id, rating_avg, rating_count, is_verified')
    .eq('is_published', true).order('created_at', { ascending: false }).limit(limit)
  if (artisans.error) throw new Error('تعذّر تحميل القائمة')
  const [names, governorates, professions] = await Promise.all([
    client.from('profiles').select('id, full_name, governorate_id').in('id', artisans.data.map((a) => a.user_id)),
    client.from('governorates').select('id, name_ar'),
    client.from('professions').select('id, name_ar, icon'),
  ])
  if (names.error || governorates.error || professions.error) throw new Error('تعذّر تحميل القائمة')
  return artisans.data.flatMap((a) => {
    const p = names.data.find((n) => n.id === a.user_id)
    const job = professions.data.find((x) => x.id === a.primary_profession_id)
    return p && job ? [{
      user_id: a.user_id as string, full_name: p.full_name as string, avatar_path: a.avatar_path as string | null,
      available_now: a.available_now as boolean, icon: job.icon as string,
      rating_avg: a.rating_avg as number | null, rating_count: a.rating_count as number, verified: a.is_verified as boolean,
      place: [job.name_ar, governorates.data.find((g) => g.id === p.governorate_id)?.name_ar, a.area_name].filter(Boolean).join('، '),
    }] : []
  })
}

export async function saveDetails(client: SupabaseClient, uid: string, input: Input): Promise<Result> {
  const bio = str(input.bio)
  const years = str(String(input.experience_years ?? ''))
  const from = str(input.work_from)
  const to = str(input.work_to)
  const days = [...new Set(list(input.work_days).map(Number))]
  const chosen = [...new Set(list(input.subcategories).map(Number))]
  if (bio.length > 1000) return { error: 'النبذة أطول من 1000 حرف.' }
  if (years && !(Number.isInteger(Number(years)) && Number(years) >= 0 && Number(years) <= 60)) return { error: 'سنوات الخبرة من 0 إلى 60.' }
  if ([from, to].some((t) => t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return { error: 'وقت العمل غير صحيح.' }
  if (days.some((d) => !Number.isInteger(d) || d < 0 || d > 6) || chosen.some((c) => !Number.isInteger(c) || c < 1)) return failed

  const saved = await client.from('artisan_profiles').update({
    bio: bio || null, experience_years: years ? Number(years) : null, work_days: days, work_from: from || null, work_to: to || null,
    accepts_requests: flag(input.accepts_requests), available_now: flag(input.available_now),
    emergency: flag(input.emergency), is_published: flag(input.is_published),
  }).eq('user_id', uid).select('user_id').single()
  if (saved.error) return failed
  const removed = await client.from('artisan_subcategories').delete().eq('artisan_id', uid)
  if (removed.error) return failed
  if (chosen.length) {
    const added = await client.from('artisan_subcategories').insert(chosen.map((subcategory_id) => ({ artisan_id: uid, subcategory_id })))
    if (added.error) return { error: 'تعذّر حفظ التخصصات.' }
  }
  return {}
}

export async function saveService(client: SupabaseClient, uid: string, input: Input): Promise<Result> {
  const id = str(input.id)
  const name = str(input.name)
  const description = str(input.description)
  const type = str(input.price_type)
  const amount = str(String(input.price ?? ''))
  if (name.length < 2 || name.length > 80) return { error: 'اكتب اسم الخدمة.' }
  if (description.length > 300) return { error: 'الوصف أطول من 300 حرف.' }
  if (!isPriceType(type)) return { error: 'اختر نوع السعر.' }
  const price = takesPrice(type) && amount ? Number(amount) : null
  if (price !== null && !(price > 0 && price <= 10_000_000)) return { error: 'السعر غير صحيح.' }
  const row = { name, description: description || null, price_type: type, price }
  const { error } = id
    ? await client.from('artisan_services').update(row).eq('id', id).eq('artisan_id', uid).select('id').single()
    : await client.from('artisan_services').insert({ ...row, artisan_id: uid })
  if (error?.message.includes('limit_reached')) return { error: `الحد الأقصى ${MAX_SERVICES} خدمة.` }
  return error ? failed : {}
}

export async function deleteService(client: SupabaseClient, uid: string, id: string) {
  if (isUuid(id)) await client.from('artisan_services').delete().eq('id', id).eq('artisan_id', uid)
}

export async function addPhoto(client: SupabaseClient, uid: string, kind: 'avatar' | 'work', file: unknown, caption: string): Promise<Result> {
  if (!(file instanceof File) || !file.size) return { error: 'اختر صورة.' }
  if (file.size > MAX_IMAGE_BYTES) return { error: 'الصورة أكبر من المسموح.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!isCleanJpeg(bytes)) return { error: 'ملف الصورة غير مقبول.' }
  if (caption.length > 200) return { error: 'الوصف أطول من 200 حرف.' }

  const path = `${uid}/${randomUUID()}.jpg`
  const storage = client.storage.from(BUCKET)
  const uploaded = await storage.upload(path, bytes, { contentType: 'image/jpeg' })
  if (uploaded.error) return { error: 'تعذّر رفع الصورة.' }

  if (kind === 'avatar') {
    const old = await client.from('artisan_profiles').select('avatar_path').eq('user_id', uid).single()
    const saved = await client.from('artisan_profiles').update({ avatar_path: path }).eq('user_id', uid).select('user_id').single()
    if (saved.error) {
      await storage.remove([path])
      return failed
    }
    if (old.data?.avatar_path) await storage.remove([old.data.avatar_path])
    return {}
  }
  const saved = await client.from('portfolio_items').insert({ artisan_id: uid, image_path: path, caption: caption || null })
  if (saved.error) {
    await storage.remove([path])
    return saved.error.message.includes('limit_reached') ? { error: 'وصلت للحد الأقصى من الصور في باقتك.' } : failed
  }
  return {}
}

export async function updatePhoto(client: SupabaseClient, uid: string, input: Input): Promise<Result> {
  const id = str(input.id)
  const caption = str(input.caption)
  if (!isUuid(id) || caption.length > 200) return failed
  const change: { caption: string | null; sort_order?: number } = { caption: caption || null }
  if (flag(input.first)) {
    const top = await client.from('portfolio_items').select('sort_order').eq('artisan_id', uid).order('sort_order').limit(1).single()
    if (top.error) return failed
    change.sort_order = top.data.sort_order - 1
  }
  const { error } = await client.from('portfolio_items').update(change).eq('id', id).eq('artisan_id', uid).select('id').single()
  return error ? failed : {}
}

export async function deletePhoto(client: SupabaseClient, uid: string, id: string) {
  if (!isUuid(id)) return
  const { data } = await client.from('portfolio_items').delete().eq('id', id).eq('artisan_id', uid).select('image_path')
  if (data?.length) await client.storage.from(BUCKET).remove(data.map((r) => r.image_path))
}

/** يستبدل مناطق الخدمة والمحافظات الإضافية. */
export async function saveCoverage(client: SupabaseClient, uid: string, input: Input): Promise<Result> {
  const ids = (v: unknown) => [...new Set(list(v).map(Number))]
  const areas = ids(input.areas)
  const governorates = ids(input.governorates)
  if ([...areas, ...governorates].some((n) => !Number.isInteger(n) || n < 1) || areas.length > 60) return failed
  for (const [table, column, values] of [['artisan_areas', 'area_id', areas], ['artisan_governorates', 'governorate_id', governorates]] as const) {
    const removed = await client.from(table).delete().eq('artisan_id', uid)
    if (removed.error) return failed
    if (values.length) {
      const added = await client.from(table).insert(values.map((v) => ({ artisan_id: uid, [column]: v })))
      if (added.error) return failed
    }
  }
  return {}
}

export async function saveLocation(client: SupabaseClient, uid: string, input: Input): Promise<Result> {
  if (input.remove) {
    const { error } = await client.from('artisan_locations').delete().eq('artisan_id', uid)
    return error ? failed : {}
  }
  const lat = Number(input.lat)
  const lng = Number(input.lng)
  const radius = Number(input.radius)
  if (!(lat >= 21 && lat <= 32 && lng >= 24 && lng <= 37)) return { error: 'الموقع خارج مصر.' }
  if (!(Number.isInteger(radius) && radius >= 1 && radius <= 200)) return { error: 'المسافة من 1 إلى 200 كم.' }
  const { error } = await client.rpc('set_my_location', { p_lat: lat, p_lng: lng, p_radius: radius })
  return error ? failed : {}
}
