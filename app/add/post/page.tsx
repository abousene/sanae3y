import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PostForm } from '@/components/post-form'
import { PageHeader, Section } from '@/components/ui/display'
import { professions } from '@/lib/professions'
import { webClient } from '@/lib/supabase/server'
import { listAreas } from '@/services/search'

export const metadata: Metadata = { title: 'منشور جديد', robots: { index: false } }

export default async function NewPost() {
  const supabase = await webClient()
  if (!(await supabase.auth.getUser()).data.user) redirect('/login')
  const { governorates } = await listAreas(supabase)
  return (
    <>
      <PageHeader title="منشور أو سؤال" lead="يظهر في المجتمع" />
      <Section>
        <PostForm professions={professions.map(({ slug, name }) => ({ slug, name }))} governorates={governorates.map((g) => ({ slug: g.slug, name: g.name_ar }))} />
      </Section>
    </>
  )
}
