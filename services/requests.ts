import type { SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { isCleanJpeg, isUuid, MAX_IMAGE_BYTES } from '../lib/profile'
import type { RequestStatus, times, urgencies } from '../lib/requests'

export type Input = Record<string, unknown>
type Result = { error?: string }
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const num = (v: unknown) => (str(v) ? Number(str(v)) : null)
const flag = (v: unknown) => v === true || v === 'on' || v === 'true'
const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(str(v)) ? str(v) : null)

const messages: [string, string][] = [
  ['limit_reached', 'وصلت للحد الأقصى. أغلق طلبًا مفتوحًا أو احذف صورة أولًا.'],
  ['past_date', 'التاريخ لا يمكن أن يكون في الماضي.'],
  ['bad_transition', 'لا يمكن تنفيذ ذلك في الحالة الحالية للطلب.'],
  ['changed', 'عدّل الصنايعي عرضه. راجع العرض الجديد ثم اقبله.'],
  ['expired', 'انتهت صلاحية هذا العرض.'],
  ['not_allowed', 'غير مسموح لحسابك بهذا الإجراء.'],
  ['not_found', 'الطلب غير متاح.'],
  ['invalid', 'راجع البيانات المدخلة.'],
  ['check constraint', 'راجع البيانات المدخلة وأطوالها.'],
]
const fail = (message: string): Result => ({ error: messages.find(([code]) => message.includes(code))?.[1] ?? 'تعذّر تنفيذ العملية.' })

export async function createRequest(client: SupabaseClient, input: Input): Promise<Result & { id?: string }> {
  const title = str(input.title)
  const description = str(input.description)
  if (title.length < 5 || title.length > 100) return { error: 'اكتب عنوانًا من 5 إلى 100 حرف.' }
  if (description.length < 10 || description.length > 2000) return { error: 'اكتب وصفًا من 10 أحرف على الأقل.' }
  if (!str(input.profession) || !str(input.governorate)) return { error: 'اختر المهنة والمحافظة.' }
  const target = str(input.artisan)
  const { data, error } = await client.rpc('create_request', {
    p_profession: str(input.profession), p_governorate: str(input.governorate), p_title: title, p_description: description,
    p_subcategory: num(input.subcategory), p_area: num(input.area), p_address: str(input.address) || null,
    p_date: date(input.preferred_date), p_time: str(input.preferred_time) || 'any', p_budget: num(input.budget),
    p_urgency: str(input.urgency) || 'normal', p_target: isUuid(target) ? target : null, p_publish: !flag(input.draft),
  })
  return error ? fail(error.message) : { id: data as string }
}

async function call(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Result> {
  const { error } = await client.rpc(fn, args)
  return error ? fail(error.message) : {}
}
const badId: Result = { error: 'الطلب غير متاح.' }

export const publishRequest = (c: SupabaseClient, id: string) => (isUuid(id) ? call(c, 'publish_request', { p_id: id }) : badId)
export const cancelRequest = (c: SupabaseClient, id: string, reason: string) => (isUuid(id) ? call(c, 'cancel_request', { p_id: id, p_reason: reason }) : badId)
export const withdrawQuotation = (c: SupabaseClient, id: string) => (isUuid(id) ? call(c, 'withdraw_quotation', { p_id: id }) : badId)
export const rejectQuotation = (c: SupabaseClient, id: string) => (isUuid(id) ? call(c, 'reject_quotation', { p_id: id }) : badId)
export const acceptQuotation = (c: SupabaseClient, id: string, seen: string) => (isUuid(id) && seen ? call(c, 'accept_quotation', { p_id: id, p_seen: seen }) : badId)

export async function submitQuotation(client: SupabaseClient, request: string, input: Input): Promise<Result> {
  const price = num(input.price)
  const days = num(input.duration_days)
  const description = str(input.work_description)
  const until = date(input.valid_until)
  if (!isUuid(request)) return badId
  if (!price || !(price > 0 && price <= 10_000_000)) return { error: 'اكتب سعرًا صحيحًا.' }
  if (!days || !Number.isInteger(days) || days < 1 || days > 365) return { error: 'مدة التنفيذ من يوم إلى 365 يومًا.' }
  if (description.length < 10) return { error: 'صف العمل المشمول (10 أحرف على الأقل).' }
  if (!until) return { error: 'حدد صلاحية العرض.' }
  return call(client, 'submit_quotation', {
    p_request: request, p_price: price, p_description: description, p_duration: days, p_valid_until: until,
    p_start: date(input.start_date), p_materials: str(input.materials) || null, p_notes: str(input.notes) || null,
  })
}

export async function addRequestPhoto(client: SupabaseClient, uid: string, request: string, file: unknown): Promise<Result> {
  if (!isUuid(request)) return badId
  if (!(file instanceof File) || !file.size) return { error: 'اختر صورة.' }
  if (file.size > MAX_IMAGE_BYTES) return { error: 'الصورة أكبر من المسموح.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!isCleanJpeg(bytes)) return { error: 'ملف الصورة غير مقبول.' }
  const path = `${uid}/${request}/${randomUUID()}.jpg`
  const storage = client.storage.from('request-media')
  const uploaded = await storage.upload(path, bytes, { contentType: 'image/jpeg' })
  if (uploaded.error) return { error: 'تعذّر رفع الصورة (الحد 4 صور).' }
  const { error } = await client.rpc('add_request_photo', { p_id: request, p_path: path })
  if (error) {
    await storage.remove([path])
    return fail(error.message)
  }
  return {}
}

export type ServiceRequest = {
  id: string; number: number; customer_id: string; target_artisan_id: string | null; profession_id: number; subcategory_id: number | null
  governorate_id: number; area_id: number | null; title: string; description: string; preferred_date: string | null
  preferred_time: keyof typeof times; budget: number | null; urgency: keyof typeof urgencies; status: RequestStatus; cancel_reason: string | null; created_at: string
}
export type Quotation = {
  id: string; request_id: string; artisan_id: string; price: number; work_description: string; materials: string | null
  duration_days: number; start_date: string | null; valid_until: string; notes: string | null
  status: 'pending' | 'accepted' | 'rejected' | 'withdrawn'; updated_at: string
}

/** ما تسمح به RLS: طلبات العميل، أو المتاحة للصنايعي. */
export async function listRequests(client: SupabaseClient, filter: { customer: string } | { open: true }) {
  let query = client.from('service_requests').select('*').order('created_at', { ascending: false }).limit(50)
  query = 'customer' in filter ? query.eq('customer_id', filter.customer) : query.in('status', ['published', 'offers'])
  const { data, error } = await query
  if (error) throw new Error('تعذّر تحميل الطلبات')
  return data as ServiceRequest[]
}

export async function myQuotations(client: SupabaseClient, uid: string) {
  const { data, error } = await client.from('quotations').select('*, service_requests(number, title, status)')
    .eq('artisan_id', uid).order('updated_at', { ascending: false }).limit(50)
  if (error) throw new Error('تعذّر تحميل العروض')
  return data as unknown as (Quotation & { service_requests: { number: number; title: string; status: RequestStatus } })[]
}

export async function getRequest(client: SupabaseClient, id: string) {
  if (!isUuid(id)) return null
  const found = await client.from('service_requests').select('*').eq('id', id).maybeSingle()
  if (found.error) throw new Error('تعذّر تحميل الطلب')
  if (!found.data) return null
  const r = found.data as ServiceRequest
  const [profession, subcategory, governorate, area, hidden, media, quotes, events, contact] = await Promise.all([
    client.from('professions').select('name_ar').eq('id', r.profession_id).maybeSingle(),
    client.from('profession_subcategories').select('name_ar').eq('id', r.subcategory_id ?? 0).maybeSingle(),
    client.from('governorates').select('name_ar').eq('id', r.governorate_id).maybeSingle(),
    client.from('areas').select('name_ar').eq('id', r.area_id ?? 0).maybeSingle(),
    client.from('request_private').select('address').eq('request_id', id).maybeSingle(),
    client.from('request_media').select('path').eq('request_id', id).order('created_at'),
    client.from('quotations').select('*').eq('request_id', id).order('price'),
    client.from('request_events').select('id, type, created_at').eq('request_id', id).order('id'),
    client.rpc('booking_contact', { p_request: id }),
  ])
  if (media.error || quotes.error || events.error || contact.error || hidden.error) throw new Error('تعذّر تحميل الطلب')
  const paths = media.data.map((m) => m.path as string)
  const signed = paths.length ? await client.storage.from('request-media').createSignedUrls(paths, 3600) : null
  const quotations = quotes.data as Quotation[]
  const ids = quotations.map((q) => q.artisan_id)
  const [names, artisans] = await Promise.all([
    client.from('profiles').select('id, full_name').in('id', ids),
    client.from('artisan_profiles').select('user_id, experience_years').in('user_id', ids),
  ])
  return {
    ...r,
    profession: profession.data?.name_ar as string | undefined,
    subcategory: subcategory.data?.name_ar as string | undefined,
    place: [governorate.data?.name_ar, area.data?.name_ar].filter(Boolean).join('، '),
    address: (hidden.data?.address ?? null) as string | null,
    photos: signed?.data?.flatMap((s) => (s.signedUrl ? [s.signedUrl] : [])) ?? [],
    quotations: quotations.map((q) => ({
      ...q,
      price: Number(q.price),
      name: (names.data?.find((n) => n.id === q.artisan_id)?.full_name ?? 'صنايعي') as string,
      experience: (artisans.data?.find((a) => a.user_id === q.artisan_id)?.experience_years ?? null) as number | null,
    })),
    events: events.data as { id: number; type: string; created_at: string }[],
    contact: ((contact.data as { full_name: string; phone: string | null }[])[0] ?? null),
  }
}
