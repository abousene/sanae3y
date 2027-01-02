import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PageHeader, Section } from '@/components/ui/display'
import { Icon, type IconName } from '@/components/ui/icons'
import { webClient } from '@/lib/supabase/server'
import { viewer } from '@/services/posts'

export const metadata: Metadata = { title: 'إضافة', robots: { index: false } }

export default async function Add() {
  const who = await viewer(await webClient())
  if (who === 'guest') redirect('/login')
  const choices: [string, IconName, string, string][] = [
    who === 'artisan'
      ? ['/add/service', 'briefcase', 'خدمة', 'اعرض خدمة تقدمها ليراها العملاء']
      : ['/requests/new', 'briefcase', 'طلب خدمة', 'اطلب صنايعي واستقبل عروض الأسعار'],
    ...(who === 'artisan' ? [] : [['/emergency', 'bell', 'طوارئ دلوقتي', 'عطل عاجل؟ نبّه صنايعية محافظتك فورًا'] as [string, IconName, string, string]]),
    ['/add/post', 'users', 'منشور أو سؤال', 'اسأل أو شارك في المجتمع'],
  ]
  return (
    <>
      <PageHeader title="ماذا تريد أن تضيف؟" />
      <Section>
        <ul className="mx-auto max-w-xl space-y-3">
          {choices.map(([href, icon, title, lead]) => (
            <li key={href}>
              <Link href={href} className="flex items-center gap-4 rounded-2xl border border-brand-100 bg-white p-5 shadow-sm hover:bg-brand-50">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><Icon name={icon} className="size-7" /></span>
                <span className="flex-1">
                  <span className="block text-lg font-extrabold">{title}</span>
                  <span className="block text-muted">{lead}</span>
                </span>
                <Icon name="chevron" className="size-5 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}
