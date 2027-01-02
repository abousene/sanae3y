import { eventNames } from './requests'

export const notificationNames: Record<string, string> = {
  ...eventNames,
  comment: 'تعليق جديد على منشورك', message: 'رسالة جديدة', new_request: 'طلب جديد يناسبك', emergency_request: '🚨 طلب طوارئ قريب منك', quoted: 'وصلك عرض سعر', quote_updated: 'عدّل صنايعي عرضه',
  quote_withdrawn: 'سُحب عرض سعر', quote_accepted: 'قُبل عرضك', quote_rejected: 'لم يُقبل عرضك', dispute_note: 'رد جديد في النزاع', review: 'وصلك تقييم جديد', review_reply: 'رد الصنايعي على تقييمك',
  verification_verified: 'تم توثيق حسابك', verification_rejected: 'رُفض طلب التوثيق', verification_needs_info: 'طلب التوثيق يحتاج استكمالًا',
}

export const notificationCategories = {
  new_requests: 'طلبات جديدة (للصنايعي)', quotes: 'عروض الأسعار وقبولها ورفضها', status: 'تغيّر حالة الطلب وإلغاؤه',
  messages: 'الرسائل الجديدة', disputes: 'النزاعات', reviews: 'التقييمات والردود', community: 'التعليقات على منشوراتك',
} as const

const inCairo = (iso: string | number, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', ...options })

/** الساعة فقط، داخل فقاعة الرسالة. */
export const clockTime = (iso: string) => inCairo(iso, { hour: 'numeric', minute: '2-digit' })

/** «اليوم» أو «أمس» أو التاريخ، بتوقيت القاهرة. */
export function dayLabel(iso: string) {
  const day = (t: string | number) => inCairo(t, { dateStyle: 'long' })
  const value = day(iso)
  if (value === day(Date.now())) return 'اليوم'
  if (value === day(Date.now() - 86_400_000)) return 'أمس'
  return value
}

export const cairoTime = (iso: string) => new Date(iso).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })

/** الصفحة التي يفتحها الإشعار. */
export const noticeHref = (n: { post_id: string | null; conversation_id: string | null; request_id: string | null }) =>
  n.post_id ? `/community/${n.post_id}` : n.conversation_id ? `/messages/${n.conversation_id}`
    : n.request_id ? `/requests/${n.request_id}` : '/account/artisan/verification'
