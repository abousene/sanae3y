import type { Metadata } from 'next'
import { Card, PageHeader, Section } from '@/components/ui/display'

const groups = [
  ['للعميل', ['أنشئ حسابًا', 'ابحث أو انشر طلبًا', 'قارن العروض واختر', 'أكّد الإتمام وقيّم']],
  ['للصنايعي', ['أنشئ ملفك', 'وثّق حسابك', 'قدّم عرضك', 'نفّذ وابنِ سمعتك']],
]

export const metadata: Metadata = { title: 'كيف تعمل المنصة؟' }

export default function HowItWorks() {
  return (
    <>
      <PageHeader title="كيف تعمل المنصة؟" lead="هكذا ستعمل صنايعي بعد اكتمال البناء." />
      {groups.map(([title, steps]) => (
        <Section key={title as string} title={title as string}>
          <ol className="grid gap-3 md:grid-cols-4">
            {(steps as string[]).map((s, i) => <li key={s}><Card title={`${i + 1}. ${s}`} /></li>)}
          </ol>
        </Section>
      ))}
    </>
  )
}
