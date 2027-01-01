import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PostForm } from '@/components/post-form'
import { ButtonLink } from '@/components/ui/button'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { webClient } from '@/lib/supabase/server'
import { viewer } from '@/services/posts'

export const metadata: Metadata = { title: 'خدمة جديدة', robots: { index: false } }

export default async function NewService() {
  const supabase = await webClient()
  const who = await viewer(supabase)
  if (who === 'guest') redirect('/login')
  const { data: { user } } = await supabase.auth.getUser()
  const published = who === 'artisan' && (await supabase.from('artisan_profiles').select('is_published').eq('user_id', user!.id).maybeSingle()).data?.is_published
  return (
    <>
      <PageHeader title="أضف خدمتك" lead="تظهر في الصفحة الرئيسية بمهنتك ومحافظتك من ملفك المهني" />
      <Section>
        {who !== 'artisan' ? (
          <Alert tone="warning">إضافة الخدمات لحسابات الصنايعية فقط.</Alert>
        ) : !published ? (
          <div className="max-w-md space-y-3">
            <Alert tone="warning">انشر ملفك المهني أولًا ثم أضف خدمتك.</Alert>
            <ButtonLink href="/account/artisan">الملف المهني</ButtonLink>
          </div>
        ) : (
          <PostForm offer />
        )}
      </Section>
    </>
  )
}
