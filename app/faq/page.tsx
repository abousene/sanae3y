import type { Metadata } from 'next'
import { PageHeader, Section } from '@/components/ui/display'
import { faqs } from '@/lib/content'

export const metadata: Metadata = { title: 'الأسئلة الشائعة' }

export default function Faq() {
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
