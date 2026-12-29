import type { Metadata } from 'next'
import { Draft } from '@/components/draft'
import { PageHeader } from '@/components/ui/display'
import { terms } from '@/lib/content'

export const metadata: Metadata = { title: 'الشروط والأحكام' }

export default function Terms() {
  return (
    <>
      <PageHeader title="الشروط والأحكام" />
      <Draft points={terms} />
    </>
  )
}
