import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { RequestForm } from '@/components/request-form'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { professions } from '@/lib/professions'
import { cairoDate } from '@/lib/requests'
import { webClient } from '@/lib/supabase/server'
import { getMe } from '@/services/auth'
import { listAreas } from '@/services/search'

export const metadata: Metadata = { title: 'طوارئ', robots: { index: false } }

// الأكثر طلبًا في الأعطال العاجلة أولًا
const first = ['plumber', 'electrician', 'appliances', 'ac', 'carpenter', 'glass', 'doors-windows', 'maintenance']

export default async function Emergency() {
  const supabase = await webClient()
  const me = await getMe(supabase)
  if (!me) redirect('/login')
  const { governorates, areas } = await listAreas(supabase)
  const rank = (slug: string) => (first.includes(slug) ? first.indexOf(slug) : first.length)

  return (
    <>
      <PageHeader title="🚨 طوارئ دلوقتي" lead="تنبيه فوري لصنايعية محافظتك الذين يستقبلون الطوارئ" />
      <Section>
        {me.role !== 'customer' ? (
          <Alert tone="warning">طلبات الطوارئ لحسابات العملاء فقط.</Alert>
        ) : (
          <div className="max-w-md space-y-4">
            <Alert tone="warning">لو فيه خطر على حياة أو حريق أو تسرب غاز، اتصل بالنجدة أو المطافي أو طوارئ الغاز فورًا.</Alert>
            <RequestForm
              emergency
              today={cairoDate()}
              professions={[...professions].sort((a, b) => rank(a.slug) - rank(b.slug)).map(({ slug, name }) => ({ slug, name }))}
              governorates={governorates}
              areas={areas}
              subcategories={[]}
              home={governorates.find((g) => g.id === me.governorate_id)?.slug ?? ''}
            />
          </div>
        )}
      </Section>
    </>
  )
}
