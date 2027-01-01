import type { Metadata } from 'next'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { privacy } from '@/lib/content'

export const metadata: Metadata = { title: 'سياسة الخصوصية', description: 'الخصوصية والإلغاء والنزاعات والتقييمات والتوثيق والإعلانات في صفحة واحدة.' }

export default function Privacy() {
  return (
    <>
      <PageHeader title="سياسة الخصوصية" lead="كل سياسات المنصة في صفحة واحدة" />
      <Section>
        <div className="mx-auto max-w-2xl space-y-4">
          <Alert tone="warning">مسودة أولية وليست نصًا قانونيًا معتمدًا. تحتاج مراجعة محامٍ قبل الإطلاق.</Alert>
          <nav aria-label="محتويات الصفحة" className="flex flex-wrap gap-2">
            {privacy.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="flex min-h-11 items-center rounded-full border border-brand-100 bg-white px-4 text-sm font-bold text-brand-700">{s.title}</a>
            ))}
          </nav>
          {privacy.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-20 rounded-2xl border border-brand-100 bg-white p-4 shadow-sm">
              <h2 id={`${s.id}-title`} className="mb-3 flex items-center gap-3 text-lg font-extrabold">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">{i + 1}</span>
                {s.title}
              </h2>
              <ul className="list-disc space-y-2 ps-5 leading-relaxed marker:text-brand-700">
                {s.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </Section>
    </>
  )
}
