// تصنيف أولي (ليس بيانات أشخاص). ينتقل إلى قاعدة البيانات في المرحلة 3 ليديره المدير.
export type Profession = { slug: string; name: string; icon: string; description: string }

const rows: [string, string, string, string][] = [
  ['electrician', 'كهربائي', '💡', 'أعطال وتأسيس كهرباء ولوحات وإنارة'],
  ['plumber', 'سباك', '🚰', 'تسريبات وتأسيس وتركيب أدوات صحية'],
  ['painter', 'نقاش', '🎨', 'دهانات وتشطيبات الحوائط'],
  ['carpenter', 'نجار', '🪚', 'أبواب ومطابخ وتصليح أثاث'],
  ['ceramic', 'فني سيراميك', '🧱', 'تركيب سيراميك وبورسلين'],
  ['marble', 'فني رخام', '🪨', 'تركيب وجلي الرخام والجرانيت'],
  ['aluminum', 'فني ألوميتال', '🪟', 'شبابيك ومطابخ ألوميتال'],
  ['glass', 'فني زجاج', '🔲', 'تركيب واستبدال الزجاج والمرايا'],
  ['blacksmith', 'حداد', '⚒️', 'أبواب وشبابيك وأعمال حديد'],
  ['ac', 'فني تكييف', '❄️', 'تركيب وصيانة وشحن التكييف'],
  ['satellite', 'فني دش', '📡', 'تركيب وضبط أطباق الاستقبال'],
  ['appliances', 'فني أجهزة منزلية', '🔌', 'غسالات وثلاجات وبوتاجازات'],
  ['maintenance', 'فني صيانة', '🔧', 'أعمال الصيانة العامة'],
  ['plaster', 'عامل محارة', '🏗️', 'محارة وترميم الحوائط'],
  ['gypsum', 'فني جبس بورد', '📐', 'أسقف وقواطع وديكورات جبس'],
  ['insulation', 'فني عزل', '🛡️', 'عزل الأسطح والحمامات'],
  ['flooring', 'فني أرضيات', '🪵', 'باركيه وأرضيات متنوعة'],
  ['doors-windows', 'فني أبواب وشبابيك', '🚪', 'تركيب وإصلاح الأبواب والشبابيك'],
  ['cctv', 'فني كاميرات مراقبة', '📹', 'تركيب وصيانة الكاميرات'],
  ['network', 'فني شبكات', '🌐', 'شبكات الإنترنت المنزلية والمكتبية'],
  ['cleaning', 'عامل نظافة', '🧹', 'تنظيف المنازل وبعد التشطيب'],
  ['moving', 'نقل أثاث', '🚚', 'فك ونقل وتركيب الأثاث'],
  ['gardening', 'خدمات حدائق', '🌿', 'تنسيق وصيانة الحدائق'],
  ['other', 'مهن أخرى', '🧰', 'خدمات مهنية أخرى للأفراد'],
]

export const professions: Profession[] = rows.map(([slug, name, icon, description]) => ({ slug, name, icon, description }))
export const findProfession = (slug: string) => professions.find((p) => p.slug === slug)

// أقسام العرض: كل مهنة في قسم واحد
const groups: { id: string; title: string; lead: string; tone: string; slugs: string[] }[] = [
  { id: 'home-services', title: 'صيانة المنزل', lead: 'أعطال وتركيبات', tone: 'bg-brand-100',
    slugs: ['electrician', 'plumber', 'ac', 'appliances', 'insulation', 'satellite'] },
  { id: 'finishing', title: 'التشطيبات والديكور', lead: 'من المحارة لحد آخر لمسة', tone: 'bg-amber-100',
    slugs: ['painter', 'plaster', 'gypsum', 'ceramic', 'marble', 'flooring', 'carpenter', 'aluminum', 'glass'] },
  { id: 'more', title: 'خدمات أخرى', lead: 'للمنزل والمكتب', tone: 'bg-slate-100',
    slugs: ['blacksmith', 'doors-windows', 'maintenance', 'cctv', 'network', 'cleaning', 'moving', 'gardening', 'other'] },
]
export const professionGroups = groups.map((g) => ({ ...g, items: g.slugs.map((s) => findProfession(s)!) }))
