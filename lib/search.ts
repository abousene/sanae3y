import { findGovernorate } from './governorates.ts'
import { findProfession } from './professions.ts'

type Params = Record<string, string | string[] | undefined>

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

export const sorts = { '': 'المتاح الآن ثم الأحدث', near: 'الأقرب', experience: 'الأكثر خبرة', price: 'أقل سعر استرشادي', rating: 'الأعلى تقييمًا' } as const
export type Sort = keyof typeof sorts

/** يقبل القيم المعروفة والأرقام ضمن حدودها فقط؛ أي قيمة أخرى في الرابط تُهمل. */
export function parseSearch(params: Params) {
  const number = (key: string, min: number, max: number) => {
    const text = first(params[key]).trim()
    const n = Number(text)
    return text && Number.isFinite(n) && n >= min && n <= max ? n : undefined
  }
  const whole = (key: string, min: number, max: number) => {
    const n = number(key, min, max)
    return n !== undefined && Number.isInteger(n) ? n : undefined
  }
  const on = (key: string) => ['on', '1', 'true'].includes(first(params[key]))
  // مصر فقط، ومقربة إلى نحو كيلومتر
  const lat = number('lat', 21, 32)
  const lng = number('lng', 24, 37)
  const located = lat !== undefined && lng !== undefined
  const sort = first(params.sort)
  return {
    profession: findProfession(first(params.profession)),
    governorate: findGovernorate(first(params.governorate)),
    subcategory: whole('subcategory', 1, 1_000_000),
    area: whole('area', 1, 1_000_000),
    lat: located ? Math.round(lat * 100) / 100 : undefined,
    lng: located ? Math.round(lng * 100) / 100 : undefined,
    maxKm: located ? whole('max_km', 1, 1000) : undefined,
    minYears: whole('min_years', 1, 60),
    maxPrice: number('max_price', 1, 10_000_000),
    available: on('available'),
    accepting: on('accepting'),
    emergency: on('emergency'),
    minRating: whole('min_rating', 1, 5),
    verified: on('verified'),
    sort: (Object.hasOwn(sorts, sort) ? sort : '') as Sort,
    page: whole('page', 1, 500) ?? 1,
  }
}
export type Filters = ReturnType<typeof parseSearch>
