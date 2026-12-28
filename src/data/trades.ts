// قائمة المهن المخطط دعمها (تصنيف، وليست بيانات أشخاص).
// تنتقل إلى جدول trades في المرحلة 2 وتُدار من لوحة الإدارة.
export const trades = [
  { slug: 'plumbing', name: 'سباكة', icon: '🚰', desc: 'تسريبات، تأسيس، تركيب أدوات صحية' },
  { slug: 'electricity', name: 'كهرباء', icon: '💡', desc: 'أعطال، تأسيس، لوحات وإنارة' },
  { slug: 'carpentry', name: 'نجارة', icon: '🪚', desc: 'أبواب، مطابخ، تصليح أثاث' },
  { slug: 'painting', name: 'نقاشة', icon: '🎨', desc: 'دهانات وتشطيبات الحوائط' },
  { slug: 'ac', name: 'تكييف وتبريد', icon: '❄️', desc: 'تركيب وصيانة وشحن فريون' },
  { slug: 'appliances', name: 'صيانة أجهزة', icon: '🔧', desc: 'غسالات، ثلاجات، بوتاجازات' },
  { slug: 'tiling', name: 'سيراميك ومحارة', icon: '🧱', desc: 'تركيب بلاط ومحارة وترميم' },
  { slug: 'aluminum', name: 'ألوميتال', icon: '🪟', desc: 'شبابيك وأبواب وإصلاحها' },
] as const
