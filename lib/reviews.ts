export const criteria = { stars: 'التقييم العام', quality: 'جودة العمل', punctuality: 'الالتزام بالموعد', behavior: 'التعامل', value: 'القيمة مقابل السعر' } as const
export const scores = { 5: '5 — ممتاز', 4: '4 — جيد جدًا', 3: '3 — جيد', 2: '2 — مقبول', 1: '1 — ضعيف' } as const
export const reportReasons = { fake: 'تقييم غير حقيقي', abuse: 'إساءة', inappropriate: 'محتوى غير لائق', other: 'سبب آخر' } as const
export const verificationStatuses = { draft: 'لم يُرسل بعد', pending: 'قيد المراجعة', verified: 'موثق', rejected: 'مرفوض', needs_info: 'يحتاج استكمال بيانات' } as const
export const documentKinds = { id_front: 'وجه البطاقة', id_back: 'ظهر البطاقة', selfie: 'صورة شخصية مع البطاقة (اختياري)' } as const
export const ratingText = (avg: number | string | null, count: number) => (count ? `★ ${Number(avg).toFixed(1)} (${count})` : 'لا تقييمات بعد')
