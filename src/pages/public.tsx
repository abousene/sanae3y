import { ButtonLink, Card, PageHeader, Section } from '../components/ui'
import { trades } from '../data/trades'

export function Services() {
  return (
    <>
      <PageHeader title="الخدمات" lead="المهن المخطط دعمها عند الإطلاق." />
      <Section>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {trades.map((t) => <Card key={t.slug} title={t.name} icon={t.icon}>{t.desc}</Card>)}
        </div>
      </Section>
    </>
  )
}

export function HowItWorks() {
  return (
    <>
      <PageHeader title="كيف تعمل المنصة" lead="هكذا ستعمل صنايعي بعد اكتمال البناء." />
      <Section title="للعميل">
        <div className="grid gap-3 md:grid-cols-4">
          <Card title="١. حساب">سجّل كعميل.</Card>
          <Card title="٢. طلب">اكتب المشكلة والمنطقة وأرفق صورًا.</Card>
          <Card title="٣. عرض">قارن السعر والتقييم واقبل عرضًا.</Card>
          <Card title="٤. تقييم">بعد إتمام الشغل قيّم الصنايعي.</Card>
        </div>
      </Section>
      <Section title="للصنايعي">
        <div className="grid gap-3 md:grid-cols-4">
          <Card title="١. حساب">سجّل كصنايعي فرد.</Card>
          <Card title="٢. توثيق">ارفع مستنداتك للمراجعة.</Card>
          <Card title="٣. عروض">قدّم عرضك على الطلبات المناسبة.</Card>
          <Card title="٤. سمعة">كل شغل مكتمل يبني تقييمك.</Card>
        </div>
      </Section>
    </>
  )
}

export function ForPros() {
  return (
    <>
      <PageHeader title="للصنايعية" lead="ملفك المهني وطلبات منطقتك في مكان واحد." />
      <Section>
        <div className="grid gap-3 md:grid-cols-3">
          <Card title="للأفراد فقط">لا حسابات محلات أو شركات.</Card>
          <Card title="ملف ومعرض أعمال">اعرض خبرتك وصور شغلك.</Card>
          <Card title="توثيق الهوية">مستنداتك خاصة، لا يراها غيرك والإدارة.</Card>
        </div>
        <div className="mt-6"><ButtonLink to="/register">سجّل كصنايعي</ButtonLink></div>
      </Section>
    </>
  )
}

export function About() {
  return (
    <>
      <PageHeader title="من نحن" />
      <Section>
        <p className="max-w-2xl text-lg">صنايعي مشروع مصري هدفه تسهيل الوصول إلى صنايعي مناسب، وإعطاء الصنايعي الفرد فرصة لعرض خبرته وبناء سمعته.</p>
      </Section>
    </>
  )
}

const faqs = [
  ['هل المنصة تعمل الآن؟', 'لا. هي قيد الإنشاء، والتسجيل والطلبات لم تُفتح بعد.'],
  ['هل يمكن لمحل أو شركة التسجيل؟', 'لا. الحسابات للعملاء والصنايعية الأفراد فقط.'],
  ['هل يوجد دفع إلكتروني؟', 'ليس ضمن النطاق الأول.'],
  ['هل يظهر رقم هاتفي للجميع؟', 'لا. التصميم يخفي الهاتف والعنوان، ولا يظهران إلا للصنايعي الذي تقبل عرضه.'],
]

export function Faq() {
  return (
    <>
      <PageHeader title="الأسئلة الشائعة" />
      <Section>
        <div className="max-w-3xl space-y-3">
          {faqs.map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-brand-100 bg-white p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  )
}

export function Contact() {
  return (
    <>
      <PageHeader title="تواصل معنا" />
      <Section><p>قنوات التواصل الرسمية لم تُحدَّد بعد. ستُضاف هنا قبل الإطلاق.</p></Section>
    </>
  )
}

function Draft({ title, points }: { title: string; points: string[] }) {
  return (
    <>
      <PageHeader title={title} />
      <Section>
        <p className="mb-4 rounded-xl bg-accent-400/20 p-4 font-semibold">مسودة أولية وليست نصًا قانونيًا معتمدًا. تحتاج مراجعة محامٍ قبل الإطلاق.</p>
        <ul className="max-w-3xl list-disc space-y-2 ps-6">
          {points.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </Section>
    </>
  )
}

export const Terms = () => (
  <Draft title="الشروط والأحكام" points={[
    'الحساب شخصي ولفرد واحد.',
    'المنصة وسيلة للربط بين العميل والصنايعي.',
    'يُمنع نشر معلومات مضللة أو تقييمات مزيفة.',
    'يجوز للإدارة إيقاف الحسابات المخالفة.',
  ]} />
)

export const Privacy = () => (
  <Draft title="سياسة الخصوصية" points={[
    'نجمع فقط البيانات اللازمة لتشغيل الخدمة.',
    'الهاتف والعنوان ومستندات التوثيق بيانات خاصة.',
    'للمستخدم طلب تعديل بياناته أو حذف حسابه.',
    'لا نبيع البيانات الشخصية.',
  ]} />
)

export function AuthSoon({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Section>
        <p className="mb-5">الحسابات تُفعَّل في المرحلة الثانية مع ربط قاعدة البيانات. لا نجمع أي بيانات الآن.</p>
        <ButtonLink to="/">العودة للرئيسية</ButtonLink>
      </Section>
    </>
  )
}

export function NotFound() {
  return (
    <>
      <PageHeader title="الصفحة غير موجودة" lead="الرابط غير صحيح أو تم نقله." />
      <Section><ButtonLink to="/">العودة للرئيسية</ButtonLink></Section>
    </>
  )
}
