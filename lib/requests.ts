export const statusNames = {
  draft: 'مسودة', published: 'في انتظار العروض', offers: 'استلمت عروضًا', selected: 'تم اختيار صنايعي', agreed: 'تم تأكيد الاتفاق',
  scheduled: 'مجدول', in_progress: 'قيد التنفيذ', completed: 'مكتمل', cancelled: 'ملغي', disputed: 'محل نزاع', closed: 'مغلق',
} as const
export type RequestStatus = keyof typeof statusNames

export const times = { any: 'أي وقت', morning: 'صباحًا', afternoon: 'ظهرًا', evening: 'مساءً' } as const
export const urgencies = { normal: 'عادي', urgent: 'مستعجل', emergency: 'طارئ' } as const
export const quoteStatuses = { pending: 'بانتظار العميل', accepted: 'مقبول', rejected: 'مرفوض', withdrawn: 'مسحوب' } as const
export const eventNames: Record<string, string> = {
  drafted: 'حُفظ كمسودة', published: 'نُشر الطلب', quoted: 'وصل عرض جديد', quote_updated: 'عُدل عرض',
  quote_withdrawn: 'سُحب عرض', quote_rejected: 'رُفض عرض', accepted: 'تم قبول عرض', cancelled: 'أُلغي الطلب',
}

/** تاريخ اليوم بتوقيت القاهرة بصيغة YYYY-MM-DD */
export const cairoDate = (addDays = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(Date.now() + addDays * 86_400_000))
