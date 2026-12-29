import Link from 'next/link'
import { ProfessionGrid } from '@/components/profession-grid'
import { SearchForm } from '@/components/search-form'
import { ButtonLink } from '@/components/ui/button'
import { Card, EmptyState, Section } from '@/components/ui/display'
import { faqs } from '@/lib/content'
import { professions } from '@/lib/professions'

// أقسام تعتمد على بيانات حقيقية: تبقى فارغة حتى يسجل الصنايعية.
const artisanSections = [
  ['الصنايعية المميزون', 'يظهر هنا الترويج المدفوع، موسومًا بأنه إعلان.'],
  ['الأعلى تقييمًا', 'تُحسب من تقييمات خدمات مكتملة.'],
  ['المتاحون الآن', 'من فعّل حالة "متاح الآن".'],
  ['أحدث الملفات المهنية', 'أحدث المنضمين.'],
]

const steps = [['١. ابحث أو اطلب', 'اختر المهنة والمحافظة، أو انشر طلبك.'], ['٢. قارن العروض', 'السعر والخبرة والتقييم.'], ['٣. اتفق وقيّم', 'تابع التنفيذ ثم قيّم التجربة.']]
const forCustomers = [['اختيار واعٍ', 'ملفات وأعمال سابقة وتقييمات.'], ['خصوصيتك', 'لا يُكشف رقمك لغير المصرح لهم.'], ['متابعة واضحة', 'سجل لكل خطوة في طلبك.']]
const forArtisans = [['ملف احترافي', 'خبرتك وأعمالك وخدماتك.'], ['طلبات منطقتك', 'حدد أين ومتى تعمل.'], ['سمعة موثقة', 'تقييمات من عملاء أتموا الخدمة.']]

function Cards({ items }: { items: string[][] }) {
  return <div className="grid gap-3 md:grid-cols-3">{items.map(([t, d]) => <Card key={t} title={t}>{d}</Card>)}</div>
}

export default function Home() {
  return (
    <>
      <div className="bg-brand-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <h1 className="text-3xl font-extrabold leading-snug md:text-4xl">محتاج صنايعي؟ ابحث في منطقتك</h1>
          <p className="mt-2 mb-6 text-brand-100">المنصة قيد الإنشاء. يمكنك إنشاء حساب الآن، والبحث والطلبات لاحقًا.</p>
          <SearchForm />
        </div>
      </div>
      <Section title="تصنيفات المهن">
        <ProfessionGrid items={professions.slice(0, 8)} />
        <div className="mt-4"><ButtonLink href="/categories" variant="outline">كل المهن</ButtonLink></div>
      </Section>
      {artisanSections.map(([title, note]) => (
        <Section key={title} title={title}>
          <EmptyState title="لا توجد ملفات بعد">{note}</EmptyState>
        </Section>
      ))}
      <Section title="كيف تعمل المنصة؟"><Cards items={steps} /></Section>
      <Section title="مميزات للعملاء"><Cards items={forCustomers} /></Section>
      <Section title="مميزات للصنايعية"><Cards items={forArtisans} /></Section>
      <Section>
        <div className="rounded-2xl bg-brand-900 p-6 text-center text-white">
          <h2 className="text-2xl font-extrabold">انضم إلى صنايعي</h2>
          <p className="mt-2 mb-4 text-brand-100">أنشئ حسابك كعميل أو صنايعي.</p>
          <ButtonLink href="/register" variant="accent">إنشاء حساب</ButtonLink>
        </div>
      </Section>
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
