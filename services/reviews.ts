import type { SupabaseClient } from '@supabase/supabase-js'
import { criteria, documentKinds, type verificationStatuses } from '../lib/reviews'
import { isUuid } from '../lib/profile'
import { addPrivatePhoto, fail, type Input } from './requests'

const gone = { error: 'غير متاح.' }
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

async function call(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<{ error?: string }> {
  const { error } = await client.rpc(fn, args)
  return error ? fail(error.message) : {}
}

export type Review = {
  id: string; first_name: string; stars: number; quality: number; punctuality: number; behavior: number; value: number
  comment: string | null; reply: string | null; created_at: string
}
export type OwnReview = Omit<Review, 'first_name'> & { status: 'published' | 'hidden' }

export async function listReviews(client: SupabaseClient, artisan: string, page = 1) {
  if (!isUuid(artisan)) return []
  const { data, error } = await client.rpc('artisan_reviews', { p_artisan: artisan, p_page: page })
  if (error) throw new Error('تعذّر تحميل التقييمات')
  return data as Review[]
}

export async function myReview(client: SupabaseClient, request: string) {
  const { data, error } = await client.from('reviews')
    .select('id, stars, quality, punctuality, behavior, value, comment, reply, created_at, status').eq('request_id', request).maybeSingle()
  if (error) throw new Error('تعذّر تحميل التقييم')
  return data as OwnReview | null
}

export async function submitReview(client: SupabaseClient, request: string, input: Input) {
  if (!isUuid(request)) return gone
  const values = Object.keys(criteria).map((k) => Number(input[k]))
  if (values.some((v) => !Number.isInteger(v) || v < 1 || v > 5)) return { error: 'اختر درجة من 1 إلى 5 لكل بند.' }
  const comment = text(input.comment)
  if (comment.length > 1000) return { error: 'التعليق أطول من 1000 حرف.' }
  const [p_stars, p_quality, p_punctuality, p_behavior, p_value] = values
  return call(client, 'submit_review', { p_request: request, p_stars, p_quality, p_punctuality, p_behavior, p_value, p_comment: comment || null })
}

export async function replyReview(client: SupabaseClient, id: string, reply: string) {
  if (!isUuid(id)) return gone
  if (reply.trim().length < 2 || reply.length > 500) return { error: 'اكتب ردك (حتى 500 حرف).' }
  return call(client, 'reply_review', { p_id: id, p_reply: reply })
}

export const reportReview = async (client: SupabaseClient, id: string, reason: string) =>
  isUuid(id) ? call(client, 'report_review', { p_id: id, p_reason: reason }) : gone

export const setFavorite = async (client: SupabaseClient, artisan: string, on: boolean) =>
  isUuid(artisan) ? call(client, 'set_favorite', { p_artisan: artisan, p_on: on }) : gone

/** المحفوظون الذين ما زال ملفهم منشورًا. */
export async function listFavorites(client: SupabaseClient) {
  const saved = await client.from('favorites').select('artisan_id').order('created_at', { ascending: false })
  if (saved.error) throw new Error('تعذّر تحميل المفضلة')
  const ids = saved.data.map((f) => f.artisan_id as string)
  const [artisans, names, professions] = await Promise.all([
    client.from('artisan_profiles').select('user_id, primary_profession_id, area_name, avatar_path, available_now, rating_avg, rating_count, is_verified')
      .in('user_id', ids).eq('is_published', true),
    client.from('profiles').select('id, full_name').in('id', ids),
    client.from('professions').select('id, name_ar, icon'),
  ])
  if (artisans.error || names.error || professions.error) throw new Error('تعذّر تحميل المفضلة')
  return ids.flatMap((id) => {
    const a = artisans.data.find((x) => x.user_id === id)
    const name = names.data.find((x) => x.id === id)?.full_name as string | undefined
    const profession = professions.data.find((p) => p.id === a?.primary_profession_id)
    return a && name ? [{ ...a, name, profession: profession?.name_ar as string, icon: profession?.icon as string }] : []
  })
}

export type Verification = { id: string; legal_name: string; status: keyof typeof verificationStatuses; admin_note: string | null; documents: string[] }

export async function getVerification(client: SupabaseClient, uid: string) {
  const { data, error } = await client.from('verification_requests').select('id, legal_name, status, admin_note')
    .eq('artisan_id', uid).order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw new Error('تعذّر تحميل التوثيق')
  if (!data) return null
  const documents = await client.from('verification_documents').select('kind').eq('request_id', data.id)
  if (documents.error) throw new Error('تعذّر تحميل التوثيق')
  return { ...data, documents: documents.data.map((d) => d.kind as string) } as Verification
}

export async function startVerification(client: SupabaseClient, name: string) {
  if (name.trim().length < 8 || name.length > 100) return { error: 'اكتب اسمك الرباعي كما في البطاقة.' }
  return call(client, 'start_verification', { p_legal_name: name })
}

export const addDocument = async (client: SupabaseClient, uid: string, request: string, kind: string, file: unknown) =>
  Object.hasOwn(documentKinds, kind)
    ? addPrivatePhoto(client, uid, request, file, 'identity-docs', 'add_verification_document', { p_kind: kind })
    : gone

export const sendVerification = async (client: SupabaseClient, id: string) =>
  isUuid(id) ? call(client, 'send_verification', { p_id: id }) : gone
