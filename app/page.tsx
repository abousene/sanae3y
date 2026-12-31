import { cookies } from 'next/headers'
import Link from 'next/link'
import { ArtisanCard } from '@/components/artisan-card'
import { ProfessionGrid } from '@/components/profession-grid'
import { SearchForm } from '@/components/search-form'
import { ButtonLink } from '@/components/ui/button'
import { Badge, Card, Section } from '@/components/ui/display'
import { faqs } from '@/lib/content'
import { professions } from '@/lib/professions'
import { ratingText } from '@/lib/reviews'
import { parseSearch } from '@/lib/search'
import { apiClient } from '@/lib/supabase/server'
import { listLatest } from '@/services/artisan'
import { searchArtisans, type SearchRow } from '@/services/search'

const SHOWN = 6

type Item = { user_id: string; full_name: string; avatar_path: string | null; icon: string; available_now: boolean; place: string; note?: string }

const fromSearch = (r: SearchRow): Item => ({ ...r, place: [r.profession, r.governorate, r.area_name].filter(Boolean).join('، '), note: ratingText(r.rating_avg, r.rating_count) })

// بيانات عامة حقيقية تُقرأ دون جلسة، فيراها الجميع بالشكل نفسه. القسم الفارغ لا يظهر.
async function artisanSections() {
  const client = apiClient()
  try {
    const [all, rated, available, latest] = await Promise.all([
      searchArtisans(client, parseSearch({})),
      searchArtisans(client, parseSearch({ sort: 'rating' })),
      searchArtisans(client, parseSearch({ available: '1' })),
      listLatest(client, SHOWN),
    ])
    const sections: { title: string; ad?: boolean; items: Item[] }[] = [
      // الترويج المدفوع فقط: فارغ ما دامت الباقات مقفلة
      { title: 'الصنايعية المميزون', ad: true, items: all.filter((r) => r.is_featured).map(fromSearch) },
      { title: 'الأعلى تقييمًا', items: rated.filter((r) => r.rating_count > 0).map(fromSearch) },
      { title: 'المتاحون الآن', items: available.map(fromSearch) },
      { title: 'أحدث الملفات المهنية', items: latest },
    ]
    return sections.filter((s) => s.items.length > 0)
  } catch (e) {
    // تعطل القوائم لا يعطل الصفحة الرئيسية
    console.error('home sections:', e)
    return []
  }
}

const steps = [['١. ابحث أو اطلب', 'اختر المهنة والمحافظة، أو انشر طلبك.'], ['٢. قارن العروض', 'السعر والخبرة والتقييم.'], ['٣. اتفق وقيّم', 'تابع التنفيذ ثم قيّم التجربة.']]
const forCustomers = [['اختيار واعٍ', 'ملفات وأعمال سابقة وتقييمات.'], ['خصوصيتك', 'لا يُكشف رقمك لغير المصرح لهم.'], ['متابعة واضحة', 'سجل لكل خطوة في طلبك.']]
const forArtisans = [['ملف احترافي', 'خبرتك وأعمالك وخدماتك.'], ['طلبات منطقتك', 'حدد أين ومتى تعمل.'], ['سمعة موثقة', 'تقييمات من عملاء أتموا الخدمة.']]

function Cards({ items }: { items: string[][] }) {
  return <div className="grid gap-3 md:grid-cols-3">{items.map(([t, d]) => <Card key={t} title={t}>{d}</Card>)}</div>
}

export default async function Home() {
  const signedIn = (await cookies()).getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value)
  const sections = await artisanSections()
  return (
    <>
      <div className="bg-brand-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h1 className="text-3xl font-extrabold leading-snug md:text-4xl">محتاج صنايعي؟ ابحث في منطقتك</h1>
          <p className="mt-2 mb-6 text-brand-100">ابحث حسب المهنة والمحافظة، أو انشر طلبك واستقبل عروض الأسعار.</p>
          <SearchForm />
        </div>
      </div>
      <Section title="تصنيفات المهن">
        <ProfessionGrid items={professions.slice(0, 8)} />
        <div className="mt-4"><ButtonLink href="/categories" variant="outline">كل المهن</ButtonLink></div>
      </Section>
      {sections.map(({ title, ad, items }) => (
        <Section key={title} title={title}>
          <ul className="grid gap-3 md:grid-cols-2">
            {items.slice(0, SHOWN).map((a) => (
              <li key={a.user_id}>
                <ArtisanCard id={a.user_id} name={a.full_name} avatar={a.avatar_path} icon={a.icon} available={a.available_now} place={a.place}>
                  {ad && <Badge tone="warning">إعلان</Badge>}
                  {a.note && <span className="block">{a.note}</span>}
                </ArtisanCard>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <Section title="كيف تعمل المنصة؟"><Cards items={steps} /></Section>
      <Section title="مميزات للعملاء"><Cards items={forCustomers} /></Section>
      <Section title="مميزات للصنايعية"><Cards items={forArtisans} /></Section>
      {!signedIn && (
        <Section>
          <div className="rounded-2xl bg-brand-900 p-6 text-center text-white">
            <h2 className="text-2xl font-extrabold">انضم إلى صنايعي</h2>
            <p className="mt-2 mb-4 text-brand-100">أنشئ حسابك كعميل أو صنايعي.</p>
            <ButtonLink href="/register" variant="accent">إنشاء حساب</ButtonLink>
          </div>
        </Section>
      )}
      <Section title="الأسئلة الشائعة">
        <div className="space-y-3">
          {faqs.slice(0, 3).map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-brand-100 bg-white p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-muted">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-3"><Link href="/faq" className="font-semibold text-brand-700 underline">كل الأسئلة</Link></p>
      </Section>
    </>
  )
}
