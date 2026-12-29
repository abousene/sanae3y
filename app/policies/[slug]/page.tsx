import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Draft } from '@/components/draft'
import { PageHeader } from '@/components/ui/display'
import { policies } from '@/lib/content'

type Props = { params: Promise<{ slug: string }> }

export const dynamicParams = false
export const generateStaticParams = () => Object.keys(policies).map((slug) => ({ slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: policies[(await params).slug]?.title }
}

export default async function Policy({ params }: Props) {
  const policy = policies[(await params).slug]
  if (!policy) notFound()
  return (
    <>
      <PageHeader title={policy.title} />
      <Draft points={policy.points} />
    </>
  )
}
