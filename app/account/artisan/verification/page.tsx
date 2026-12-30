import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { verificationSendAction, verificationStartAction } from '@/app/actions/reviews'
import { ActionForm } from '@/components/action-form'
import { PhotoForm } from '@/components/photo-form'
import { ButtonLink } from '@/components/ui/button'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { Input } from '@/components/ui/field'
import { documentKinds, verificationStatuses } from '@/lib/reviews'
import { webClient } from '@/lib/supabase/server'
import { getVerification } from '@/services/reviews'

export const metadata: Metadata = { title: 'توثيق الحساب', robots: { index: false } }

export default async function Verification() {
  const supabase = await webClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const artisan = await supabase.from('artisan_profiles').select('is_verified').eq('user_id', user.id).maybeSingle()
  if (!artisan.data) redirect('/account')
  const v = await getVerification(supabase, user.id)
  const verified = artisan.data.is_verified
  const editable = v?.status === 'draft' || v?.status === 'needs_info'
  const status = verified ? 'verified' : v && v.status !== 'verified' ? v.status : null

  return (
    <>
      <PageHeader title="توثيق الحساب" lead={status ? verificationStatuses[status] : 'غير مقدم'} />
      <Section>
        <div className="max-w-md space-y-4">
          {verified && <Alert tone="success">حسابك موثق وتظهر الشارة على ملفك. تغيير اسم الحساب يسقط التوثيق.</Alert>}
          {!verified && v?.status === 'pending' && <Alert>طلبك قيد المراجعة.</Alert>}
          {!verified && v?.status === 'rejected' && <Alert tone="danger">رُفض الطلب: {v.admin_note}. يمكنك التقديم من جديد.</Alert>}
          {!verified && v?.status === 'needs_info' && <Alert tone="warning">مطلوب استكمال: {v.admin_note}</Alert>}
          {!verified && v?.status !== 'pending' && (
            <>
              <p className="text-muted">
                صور بطاقتك تُحفظ في مخزن خاص، لا تظهر في ملفك العام، ولا يطّلع عليها إلا مشرف مخوّل. لا نطلب كتابة الرقم القومي.
              </p>
              <ActionForm action={verificationStartAction} submit={editable ? 'تحديث الاسم' : 'بدء طلب التوثيق'}>
                <Input label="الاسم رباعي كما في البطاقة" name="legal_name" minLength={8} maxLength={100} defaultValue={v?.legal_name ?? ''} required />
              </ActionForm>
            </>
          )}
        </div>
      </Section>
      {!verified && v && editable && (
        <Section title="المستندات">
          <div className="max-w-md space-y-6">
            {Object.entries(documentKinds).map(([kind, label]) => (
              <div key={kind}>
                {v.documents.includes(kind) && <p className="mb-2 font-semibold text-success">✓ رُفع: {label}</p>}
                <PhotoForm kind="identity" request={v.id} doc={kind} label={label} submit={`رفع ${label}`} />
              </div>
            ))}
            <ActionForm action={verificationSendAction} submit="إرسال للمراجعة"><input type="hidden" name="id" value={v.id} /></ActionForm>
          </div>
        </Section>
      )}
      <Section><ButtonLink variant="outline" href="/account/artisan">رجوع لملفي</ButtonLink></Section>
    </>
  )
}
