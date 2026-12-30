import { eventNames } from './requests'

export const notificationNames: Record<string, string> = {
  ...eventNames,
  message: 'رسالة جديدة', new_request: 'طلب جديد يناسبك', quoted: 'وصلك عرض سعر', quote_updated: 'عدّل صنايعي عرضه',
  quote_withdrawn: 'سُحب عرض سعر', quote_accepted: 'قُبل عرضك', quote_rejected: 'لم يُقبل عرضك', dispute_note: 'رد جديد في النزاع', review: 'وصلك تقييم جديد', review_reply: 'رد الصنايعي على تقييمك',
  verification_verified: 'تم توثيق حسابك', verification_rejected: 'رُفض طلب التوثيق', verification_needs_info: 'طلب التوثيق يحتاج استكمالًا',
}

export const notificationCategories = {
  new_requests: 'طلبات جديدة (للصنايعي)', quotes: 'عروض الأسعار وقبولها ورفضها', status: 'تغيّر حالة الطلب وإلغاؤه',
  messages: 'الرسائل الجديدة', disputes: 'النزاعات', reviews: 'التقييمات والردود',
} as const

export const cairoTime = (iso: string) => new Date(iso).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })
