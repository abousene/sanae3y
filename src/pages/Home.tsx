import { ButtonLink, Card, Section } from '../components/ui'
import { trades } from '../data/trades'

export function Home() {
  return (
    <>
      <div className="bg-brand-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-snug">محتاج صنايعي؟ اطلب وقارن واختار</h1>
          <p className="mt-4 max-w-xl text-lg text-brand-100">صنايعي منصة مصرية تربطك بصنايعية أفراد. المنصة قيد الإنشاء، والطلبات لم تُفتح بعد.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <ButtonLink to="/services" variant="accent">تصفح الخدمات</ButtonLink>
            <ButtonLink to="/for-pros" variant="light">أنا صنايعي</ButtonLink>
          </div>
        </div>
      </div>
      <Section title="الخدمات المخطط لها">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {trades.map((t) => <Card key={t.slug} title={t.name} icon={t.icon}>{t.desc}</Card>)}
        </div>
      </Section>
      <Section title="ثلاث خطوات">
        <div className="grid gap-3 md:grid-cols-3">
          <Card title="١. اكتب طلبك">حدد المهنة والمنطقة واشرح المشكلة.</Card>
          <Card title="٢. قارن العروض">تصلك عروض من صنايعية موثقين.</Card>
          <Card title="٣. اختار وقيّم">اتفق، ونفذ الشغل، ثم قيّم التجربة.</Card>
        </div>
      </Section>
    </>
  )
}
