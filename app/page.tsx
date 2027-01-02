import { cookies } from 'next/headers'
import Link from 'next/link'
import { ArtisanCard } from '@/components/artisan-card'
import { PostCard } from '@/components/post-card'
import { ProfessionGrid } from '@/components/profession-grid'
import { SearchForm } from '@/components/search-form'
import { ButtonLink } from '@/components/ui/button'
import { Badge, EmptyState, Section } from '@/components/ui/display'
import { faqs } from '@/lib/content'
import { professions } from '@/lib/professions'
import { ratingText } from '@/lib/reviews'
import { parseSearch } from '@/lib/search'
import { apiClient, webClient } from '@/lib/supabase/server'
import { listFeed, viewer } from '@/services/posts'
import { searchArtisans, type SearchRow } from '@/services/search'

const SHOWN = 6

type Item = { user_id: string; full_name: string; avatar_path: string | null; icon: string; available_now: boolean; place: string; note?: string; verified?: boolean }

const fromSearch = (r: SearchRow): Item => ({ ...r, place: [r.profession, r.governorate, r.area_name].filter(Boolean).join('، '), note: ratingText(r.rating_avg, r.rating_count), verified: r.is_verified })

// بيانات عامة حقيقية تُقرأ دون جلسة، فيراها الجميع بالشكل نفسه. القسم الفارغ لا يظهر.
async function artisanSections() {
  const client = apiClient()
  try {
    const [all, rated] = await Promise.all([
      searchArtisans(client, parseSearch({})),
      searchArtisans(client, parseSearch({ sort: 'rating' })),
    ])
    const sections: { title: string; lead: string; more: string; ad?: boolean; items: Item[] }[] = [
      // الترويج المدفوع فقط: فارغ ما دامت الباقات مقفلة
      { title: 'الصنايعية المميزون', lead: 'إعلانات مدفوعة', more: '/search', ad: true, items: all.filter((r) => r.is_featured).map(fromSearch) },
      { title: 'الأعلى تقييمًا', lead: 'حسب تقييمات العملاء', more: '/search?sort=rating', items: rated.filter((r) => r.rating_count > 0).map(fromSearch) },
    ]
    return sections.filter((s) => s.items.length > 0)
  } catch (e) {
    // تعطل القوائم لا يعطل الصفحة الرئيسية
    console.error('home sections:', e)
    return []
  }
}

async function latestServices() {
  try {
    const client = await webClient()
    const [items, who] = await Promise.all([listFeed(client, 'services', { limit: SHOWN }), viewer(client)])
    return { items, who }
  } catch (e) {
    console.error('home feed:', e)
    return { items: [], who: 'guest' as const }
  }
}

export default async function Home() {
  const signedIn = (await cookies()).getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value)
  const [sections, feed] = await Promise.all([artisanSections(), latestServices()])
  return (
    <>
      <div className="bg-brand-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h1 className="text-3xl font-extrabold leading-snug md:text-4xl">محتاج صنايعي؟ ابحث في منطقتك</h1>
          <p className="mt-2 mb-6 text-brand-100">ابحث حسب المهنة والمحافظة، أو انشر طلبك واستقبل عروض الأسعار.</p>
          <SearchForm />
          <Link href="/emergency" className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-white bg-danger px-4 font-extrabold text-white">
            🚨 طوارئ دلوقتي
          </Link>
        </div>
      </div>
      <Section title="تصنيفات المهن">
        <ProfessionGrid items={professions.slice(0, 9)} />
        <div className="mt-4"><ButtonLink href="/categories" variant="outline">كل المهن</ButtonLink></div>
      </Section>
      <section className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold">أحدث الطلبات والخدمات</h2>
            <p className="text-sm text-muted">من العملاء والصنايعية</p>
          </div>
          {feed.items.length > 0 && <Link href="/services" aria-label="عرض الكل: أحدث الطلبات والخدمات" className="min-h-11 shrink-0 content-center rounded-full bg-brand-50 px-4 text-sm font-bold text-brand-700">عرض الكل</Link>}
        </div>
        {feed.items.length === 0 ? (
          <EmptyState title="لا توجد طلبات أو خدمات بعد"><ButtonLink href="/add">أضف أول منشور</ButtonLink></EmptyState>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {feed.items.map((p) => <li key={p.id} className="min-w-0"><PostCard item={p} viewer={feed.who} /></li>)}
          </ul>
        )}
      </section>
      {sections.map(({ title, lead, more, ad, items }) => (
        <section key={title} className="mx-auto max-w-6xl px-4 py-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold">{title}</h2>
              <p className="text-sm text-muted">{lead}</p>
            </div>
            <Link href={more} aria-label={`عرض الكل: ${title}`} className="min-h-11 shrink-0 content-center rounded-full bg-brand-50 px-4 text-sm font-bold text-brand-700">عرض الكل</Link>
          </div>
          {/* على الهاتف تُمرَّر البطاقات أفقيًا */}
          <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:grid-cols-2 md:px-0 lg:grid-cols-3">
            {items.slice(0, SHOWN).map((a) => (
              <li key={a.user_id} className={`shrink-0 snap-start md:w-auto ${items.length > 1 ? 'w-[85%]' : 'w-full'}`}>
                <ArtisanCard id={a.user_id} name={a.full_name} avatar={a.avatar_path} icon={a.icon} available={a.available_now} place={a.place}>
                  {ad && <Badge tone="warning">إعلان</Badge>}
                  {a.note && <span className="block text-sm font-semibold">{a.note}</span>}
                  {a.verified && <Badge tone="success">✓ موثق</Badge>}
                </ArtisanCard>
              </li>
            ))}
          </ul>
        </section>
      ))}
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
