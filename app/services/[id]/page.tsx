import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { PostCard } from '@/components/post-card'
import { Section } from '@/components/ui/display'
import { kindNames } from '@/lib/posts'
import { webClient } from '@/lib/supabase/server'
import { listFeed, viewer } from '@/services/posts'

type Props = { params: Promise<{ id: string }> }

const load = cache(async (id: string) => (await listFeed(await webClient(), 'services', { id }))[0])

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id)
  if (!p) return {}
  const title = `${kindNames[p.kind]}: ${p.title}`
  return { title, description: p.body.slice(0, 160), openGraph: { title, description: p.body.slice(0, 160) } }
}

export default async function Service({ params }: Props) {
  const post = await load((await params).id)
  if (!post) notFound()
  const who = await viewer(await webClient())
  return (
    <Section>
      <div className="mx-auto max-w-xl space-y-4">
        <Link href="/services" className="inline-block min-h-11 content-center font-semibold text-brand-700 underline">كل الطلبات والخدمات</Link>
        <h1 className="sr-only">{post.title}</h1>
        <PostCard item={post} viewer={who} full />
      </div>
    </Section>
  )
}
