'use client'

import { Button } from '@/components/ui/button'
import { Alert, Section } from '@/components/ui/display'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Section>
      <Alert tone="danger">حدث خطأ غير متوقع.</Alert>
      <Button className="mt-4" onClick={reset}>أعد المحاولة</Button>
    </Section>
  )
}
