import type { SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { audioKind, MAX_VOICE_BYTES } from '../lib/audio'
import { findProfession } from '../lib/professions'
import type { disputeReasons, disputeStatuses } from '../lib/requests'
import { hasPhone, NO_PHONE } from '../lib/posts'
import { isCleanJpeg, isUuid, MAX_IMAGE_BYTES } from '../lib/profile'
import type { RequestStatus, times, urgencies } from '../lib/requests'

export type Input = Record<string, unknown>
type Result = { error?: string }
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
const num = (v: unknown) => (str(v) ? Number(str(v)) : null)
const flag = (v: unknown) => v === true || v === 'on' || v === 'true'
const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(str(v)) ? str(v) : null)

const messages: [string, string][] = [
  ['quote_limit', 'وصلت لحد العروض الشهري في باقتك.'],
  ['price_missing', 'حدد سعر كل باقة مفعّلة أولًا.'],
  ['duplicate_payment', 'رقم العملية مسجل من قبل.'],
  ['emergency_limit', 'أرسلت 3 طلبات طوارئ خلال يوم. أرسل طلبًا عاديًا أو انتظر.'],
  ['limit_reached', 'وصلت للحد الأقصى. أغلق طلبًا مفتوحًا أو احذف صورة أولًا.'],
  ['reason_required', 'اكتب سبب الإلغاء.'],
  ['one_open_dispute', 'يوجد نزاع مفتوح على هذا الطلب.'],
  ['one_open_complaint', 'بلاغك السابق ما زال قيد المراجعة.'],
  ['blocked', 'المراسلة محظورة بينك وبين هذا المستخدم.'],
  ['too_fast', 'رسائل كثيرة. انتظر قليلًا ثم أعد المحاولة.'],
  ['review_locked', 'لا يمكن تعديل التقييم بعد رد الصنايعي أو مرور 7 أيام.'],
  ['documents_required', 'ارفع صورة وجه البطاقة وظهرها أولًا.'],
  ['past_date', 'التاريخ لا يمكن أن يكون في الماضي.'],
  ['bad_transition', 'لا يمكن تنفيذ ذلك في الحالة الحالية للطلب.'],
  ['changed', 'عدّل الصنايعي عرضه. راجع العرض الجديد ثم اقبله.'],
  ['expired', 'انتهت صلاحية هذا العرض.'],
  ['not_allowed', 'غير مسموح لحسابك بهذا الإجراء.'],
  ['not_found', 'الطلب غير متاح.'],
  ['invalid', 'راجع البيانات المدخلة.'],
  ['check constraint', 'راجع البيانات المدخلة وأطوالها.'],
]
export const fail = (message: string): Result => ({ error: messages.find(([code]) => message.includes(code))?.[1] ?? 'تعذّر تنفيذ العملية.' })

export async function createRequest(client: SupabaseClient, input: Input): Promise<Result & { id?: string }> {
  const emergency = flag(input.emergency)
  const voice = input.voice instanceof File && input.voice.size > 0
  const title = emergency ? `طوارئ — ${findProfession(str(input.profession))?.name ?? 'صنايعي'}` : str(input.title)
  // مع الرسالة الصوتية أو الطوارئ لا يلزم كتابة وصف طويل
  const typed = str(input.description)
  const description = typed.length >= 10 || !(voice || emergency) ? typed
    : [typed, voice ? 'التفاصيل في الرسالة الصوتية.' : 'محتاج صنايعي بشكل عاجل.'].filter(Boolean).join(' — ')
  if (title.length < 5 || title.length > 100) return { error: 'اكتب عنوانًا من 5 إلى 100 حرف.' }
  if (description.length < 10 || description.length > 2000) return { error: 'اكتب وصفًا من 10 أحرف على الأقل.' }
  if (!str(input.profession) || !str(input.governorate)) return { error: 'اختر المهنة والمحافظة.' }
  const target = str(input.artisan)
  const show = flag(input.public) && !isUuid(target)
  if (show && (hasPhone(title) || hasPhone(description))) return { error: NO_PHONE }
  const { data, error } = await client.rpc('create_request', {
    p_profession: str(input.profession), p_governorate: str(input.governorate), p_title: title, p_description: description,
    p_subcategory: num(input.subcategory), p_area: num(input.area), p_address: str(input.address) || null,
    p_date: date(input.preferred_date), p_time: str(input.preferred_time) || 'any', p_budget: num(input.budget),
    p_urgency: emergency ? 'emergency' : str(input.urgency) || 'normal', p_target: isUuid(target) ? target : null, p_publish: !flag(input.draft),
  })
  if (error) return fail(error.message)
  // فشل العرض العام لا يلغي الطلب؛ يبقى خاصًا ويمكن عرضه من صفحته
  if (show) await client.rpc('set_request_public', { p_id: data as string, p_public: true })
  return { id: data as string }
}

export async function setRequestPublic(client: SupabaseClient, id: string, show: boolean): Promise<Result> {
  if (!isUuid(id)) return badId
  const { error } = await client.rpc('set_request_public', { p_id: id, p_public: show })
  if (error?.message.includes('phone_not_allowed')) return { error: NO_PHONE }
  return error ? fail(error.message) : {}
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

export const addRequestPhoto = (client: SupabaseClient, uid: string, request: string, file: unknown) =>
  addPrivatePhoto(client, uid, request, file, 'request-media', 'add_request_photo')
export const addEvidence = (client: SupabaseClient, uid: string, dispute: string, file: unknown) =>
  addPrivatePhoto(client, uid, dispute, file, 'dispute-evidence', 'add_dispute_evidence')

export const advanceRequest = (c: SupabaseClient, id: string, step: string, when: unknown) =>
  isUuid(id) ? call(c, 'advance_request', { p_id: id, p_step: step, p_date: date(when) }) : badId
export const addDisputeNote = (c: SupabaseClient, id: string, note: string) =>
  isUuid(id) && note.trim().length >= 2 && note.length <= 1000 ? call(c, 'add_dispute_note', { p_dispute: id, p_body: note }) : { error: 'اكتب ردك (حتى 1000 حرف).' }
export const withdrawDispute = (c: SupabaseClient, id: string) => (isUuid(id) ? call(c, 'withdraw_dispute', { p_dispute: id }) : badId)

export async function openDispute(client: SupabaseClient, request: string, input: Input): Promise<Result> {
  const details = str(input.details)
  if (!isUuid(request)) return badId
  if (details.length < 10 || details.length > 2000) return { error: 'اشرح المشكلة في 10 أحرف على الأقل.' }
  return call(client, 'open_dispute', { p_request: request, p_reason: str(input.reason), p_details: details })
}

export async function fileComplaint(client: SupabaseClient, target: string, input: Input): Promise<Result> {
  const details = str(input.details)
  if (!isUuid(target)) return badId
  if (details.length < 10 || details.length > 1000) return { error: 'اشرح البلاغ في 10 أحرف على الأقل.' }
  return call(client, 'file_complaint', { p_target: target, p_reason: str(input.reason), p_details: details })
}

export async function addRequestVoice(client: SupabaseClient, uid: string, request: string, file: unknown): Promise<Result> {
  if (!isUuid(request)) return badId
  if (!(file instanceof File) || !file.size) return { error: 'سجّل رسالتك أولًا.' }
  if (file.size > MAX_VOICE_BYTES) return { error: 'التسجيل أطول من المسموح.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const kind = audioKind(bytes)
  if (!kind) return { error: 'ملف الصوت غير مقبول.' }
  const path = `${uid}/${request}/${randomUUID()}.${kind.ext}`
  const storage = client.storage.from('request-voice')
  const uploaded = await storage.upload(path, bytes, { contentType: kind.type })
  if (uploaded.error) return { error: 'تعذّر رفع التسجيل.' }
  const { error } = await client.rpc('set_request_voice', { p_id: request, p_path: path })
  if (error) {
    await storage.remove([path])
    return fail(error.message)
  }
  return {}
}

/** `folder` هو الطلب أو النزاع، والمسار {المستخدم}/{folder}/ملف */
export async function addPrivatePhoto(client: SupabaseClient, uid: string, folder: string, file: unknown, bucket: string, fn: 'add_request_photo' | 'add_dispute_evidence' | 'send_message' | 'add_verification_document', extra: Record<string, string> = {}): Promise<Result> {
  if (!isUuid(folder)) return badId
  if (!(file instanceof File) || !file.size) return { error: 'اختر صورة.' }
  if (file.size > MAX_IMAGE_BYTES) return { error: 'الصورة أكبر من المسموح.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!isCleanJpeg(bytes)) return { error: 'ملف الصورة غير مقبول.' }
  const path = `${uid}/${folder}/${randomUUID()}.jpg`
  const storage = client.storage.from(bucket)
  const uploaded = await storage.upload(path, bytes, { contentType: 'image/jpeg' })
  if (uploaded.error) return { error: 'تعذّر رفع الصورة (الحد 4 صور).' }
  const key = { add_request_photo: { p_id: folder, p_path: path }, add_dispute_evidence: { p_dispute: folder, p_path: path }, send_message: { p_conversation: folder, p_image: path }, add_verification_document: { p_id: folder, p_path: path, ...extra } }
  const { error } = await client.rpc(fn, key[fn])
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
  voice_path: string | null
  cancelled_by: string | null; cancelled_from: RequestStatus | null
}
export type Booking = { artisan_id: string; price: number; scheduled_date: string | null; started_at: string | null; completed_at: string | null }
export type Dispute = {
  id: string; opened_by: string; reason: keyof typeof disputeReasons; details: string
  status: keyof typeof disputeStatuses; resolution: string | null; created_at: string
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
  const heard = r.voice_path ? await client.storage.from('request-voice').createSignedUrl(r.voice_path, 3600) : null
  const quotations = quotes.data as Quotation[]
  const ids = quotations.map((q) => q.artisan_id)
  const [names, artisans] = await Promise.all([
    client.from('profiles').select('id, full_name').in('id', ids),
    client.from('artisan_profiles').select('user_id, experience_years').in('user_id', ids),
  ])
  const [booking, disputes] = await Promise.all([
    client.from('bookings').select('artisan_id, price, scheduled_date, started_at, completed_at').eq('request_id', id).maybeSingle(),
    client.from('disputes').select('id, opened_by, reason, details, status, resolution, created_at').eq('request_id', id).order('created_at'),
  ])
  if (booking.error || disputes.error) throw new Error('تعذّر تحميل الطلب')
  const disputeIds = disputes.data.map((d) => d.id as string)
  const [notes, evidence] = await Promise.all([
    client.from('dispute_notes').select('id, dispute_id, author_id, body').in('dispute_id', disputeIds).order('id'),
    client.from('dispute_evidence').select('dispute_id, path').in('dispute_id', disputeIds).order('created_at'),
  ])
  if (notes.error || evidence.error) throw new Error('تعذّر تحميل النزاع')
  const files = evidence.data.map((e) => e.path as string)
  const links = files.length ? await client.storage.from('dispute-evidence').createSignedUrls(files, 3600) : null

  return {
    ...r,
    booking: booking.data as Booking | null,
    disputes: (disputes.data as Dispute[]).map((d) => ({
      ...d,
      notes: notes.data.filter((n) => n.dispute_id === d.id) as { id: number; author_id: string; body: string }[],
      evidence: evidence.data.flatMap((e) => {
        const url = e.dispute_id === d.id ? links?.data?.find((l) => l.path === e.path)?.signedUrl : null
        return url ? [url] : []
      }),
    })),
    profession: profession.data?.name_ar as string | undefined,
    subcategory: subcategory.data?.name_ar as string | undefined,
    place: [governorate.data?.name_ar, area.data?.name_ar].filter(Boolean).join('، '),
    address: (hidden.data?.address ?? null) as string | null,
    photos: signed?.data?.flatMap((s) => (s.signedUrl ? [s.signedUrl] : [])) ?? [],
    voice: heard?.data?.signedUrl ?? null,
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
