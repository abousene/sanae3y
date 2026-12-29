// محافظات مصر. المعرّف هنا ثابت للروابط. المدن والمناطق تُضاف في المرحلة 4.
const rows: [string, string][] = [
  ['cairo', 'القاهرة'], ['giza', 'الجيزة'], ['alexandria', 'الإسكندرية'], ['qalyubia', 'القليوبية'],
  ['dakahlia', 'الدقهلية'], ['sharqia', 'الشرقية'], ['gharbia', 'الغربية'], ['monufia', 'المنوفية'],
  ['beheira', 'البحيرة'], ['kafr-el-sheikh', 'كفر الشيخ'], ['damietta', 'دمياط'], ['port-said', 'بورسعيد'],
  ['ismailia', 'الإسماعيلية'], ['suez', 'السويس'], ['north-sinai', 'شمال سيناء'], ['south-sinai', 'جنوب سيناء'],
  ['beni-suef', 'بني سويف'], ['faiyum', 'الفيوم'], ['minya', 'المنيا'], ['asyut', 'أسيوط'], ['sohag', 'سوهاج'],
  ['qena', 'قنا'], ['luxor', 'الأقصر'], ['aswan', 'أسوان'], ['red-sea', 'البحر الأحمر'],
  ['new-valley', 'الوادي الجديد'], ['matrouh', 'مطروح'],
]

export const governorates = rows.map(([slug, name]) => ({ slug, name }))
export const findGovernorate = (slug: string) => governorates.find((g) => g.slug === slug)
