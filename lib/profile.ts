export const priceTypes = {
  fixed: 'سعر ثابت', from: 'يبدأ من', inspection: 'حسب المعاينة', hour: 'بالساعة',
  day: 'باليوم', meter: 'بالمتر', agreement: 'حسب الاتفاق',
} as const
export type PriceType = keyof typeof priceTypes
export const isPriceType = (v: string): v is PriceType => Object.hasOwn(priceTypes, v)
export const takesPrice = (t: PriceType) => t !== 'inspection' && t !== 'agreement'

export function priceText(type: PriceType, price: number | null) {
  return price && takesPrice(type) ? `${priceTypes[type]}: ${price} ج.م` : priceTypes[type]
}

export const weekDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export const MAX_IMAGE_BYTES = 600 * 1024
export const MAX_PHOTOS = 12
export const MAX_SERVICES = 20

/** JPEG فقط وبلا بيانات EXIF (قد تحمل موقع التصوير). */
export function isCleanJpeg(b: Uint8Array) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return false
  let i = 2
  while (i + 3 < b.length && b[i] === 0xff) {
    const marker = b[i + 1]
    if (marker === 0xe1) return false
    if (marker === 0xda) return true
    const length = (b[i + 2] << 8) | b[i + 3]
    if (length < 2) return false
    i += 2 + length
  }
  return false
}

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
