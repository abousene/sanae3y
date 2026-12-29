import { Alert, Section } from './ui/display'

export function Draft({ points }: { points: string[] }) {
  return (
    <Section>
      <Alert tone="warning">مسودة أولية وليست نصًا قانونيًا معتمدًا. تحتاج مراجعة محامٍ قبل الإطلاق.</Alert>
      <ul className="mt-4 max-w-3xl list-disc space-y-2 ps-6">
        {points.map((p) => <li key={p}>{p}</li>)}
      </ul>
    </Section>
  )
}
