export const kindNames = { request: 'طلب خدمة', offer: 'خدمة', question: 'سؤال', post: 'منشور' } as const
export type Kind = keyof typeof kindNames

/** يطابق private.has_phone في قاعدة البيانات، لرسالة مبكرة قبل الإرسال. */
export function hasPhone(text: string) {
  const digits = text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[\s().+_-]/g, '')
  return /\d{10,}/.test(digits)
}

export const NO_PHONE = 'لا تكتب رقم هاتف في المحتوى العام. التواصل يكون بالمراسلة داخل المنصة.'
