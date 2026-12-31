export type Plan = {
  code: string; name_ar: string; price_month: number | null; price_year: number | null
  photo_limit: number; monthly_quote_limit: number | null; featured: boolean; is_active?: boolean
}
export const payMethods = { cash: 'نقدًا', wallet: 'محفظة إلكترونية', instapay: 'InstaPay', bank: 'تحويل بنكي' } as const
export const planFeatures = (p: Plan) =>
  [`حتى ${p.photo_limit} صورة في المعرض`, p.monthly_quote_limit ? `${p.monthly_quote_limit} عرض سعر في الشهر` : 'عروض أسعار بلا حد', ...(p.featured ? ['ظهور مميز في البحث، بعلامة «إعلان»'] : [])]
