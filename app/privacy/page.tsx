import type { Metadata } from 'next'
import { Draft } from '@/components/draft'
import { PageHeader } from '@/components/ui/display'
import { privacy } from '@/lib/content'

export const metadata: Metadata = { title: 'سياسة الخصوصية' }

export default function Privacy() {
  return (
    <>
      <PageHeader title="سياسة الخصوصية" />
      <Draft points={privacy} />
    </>
  )
}
