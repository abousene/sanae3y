import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { deletionAction, logoutAction, passwordAction, profileAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Button, ButtonLink } from '@/components/ui/button'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { webClient } from '@/lib/supabase/server'
import { myAdmin } from '@/services/admin'
import { getMe } from '@/services/auth'

export const metadata: Metadata = { title: 'حسابي', robots: { index: false } }

export default async function Account() {
  const supabase = await webClient()
  const me = await getMe(supabase)
  if (!me) redirect('/login')
  const [governorates, professions] = await Promise.all([
    supabase.from('governorates').select('id, name_ar').order('id'),
    supabase.from('professions').select('id, name_ar').order('sort_order'),
  ])
  if (governorates.error || professions.error) throw new Error('تعذّر تحميل القوائم')

  return (
    <>
      <PageHeader title="حسابي" />
      {(await myAdmin(supabase)) && <Section title="الإدارة"><ButtonLink href="/admin">لوحة الإدارة</ButtonLink></Section>}
      <Section title={me.artisan ? 'الطلبات والعروض' : 'طلباتي'}>
        <ButtonLink href="/requests">{me.artisan ? 'طلبات العملاء وعروضي' : 'طلبات الخدمة'}</ButtonLink>
        <p className="mt-3 flex flex-wrap gap-3">
          <ButtonLink variant="outline" href="/messages">الرسائل</ButtonLink>
          {!me.artisan && <ButtonLink variant="outline" href="/favorites">المفضلة</ButtonLink>}
          <ButtonLink variant="outline" href="/notifications">الإشعارات وإعداداتها</ButtonLink>
        </p>
      </Section>
      {me.artisan && (
        <Section title="ملفي المهني">
          <p className="mb-3 text-muted">أضف نبذتك وخدماتك وصور أعمالك، ثم انشر الملف ليراه العملاء.</p>
          <ButtonLink href="/account/artisan">تعديل الملف المهني</ButtonLink>
        </Section>
      )}
      <Section title="بياناتي">
        <p className="mb-2 font-semibold">نوع الحساب: {me.role === 'artisan' ? 'صنايعي' : 'عميل'}</p>
        <p className="mb-4">رقم الموبايل: <bdi dir="ltr">{me.phone ?? '—'}</bdi></p>
        {me.status === 'suspended' && <Alert tone="danger">حسابك موقوف، ولا يمكن تعديل بياناته.</Alert>}
        <ActionForm action={profileAction} submit="حفظ البيانات">
          <Input label="الاسم" name="full_name" defaultValue={me.full_name} maxLength={80} required />
          <Input label="البريد الإلكتروني (اختياري)" name="email" type="email" dir="ltr" defaultValue={me.contact_email ?? ''} />
          <Select label="المحافظة" name="governorate_id" defaultValue={me.governorate_id ?? ''}>
            <option value="">اختر المحافظة</option>
            {governorates.data.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}
          </Select>
          {me.artisan && (
            <>
              <Select label="المهنة الأساسية" name="profession_id" defaultValue={me.artisan.primary_profession_id}>
                {professions.data.map((p) => <option key={p.id} value={p.id}>{p.name_ar}</option>)}
              </Select>
              <Input label="المنطقة" name="area" defaultValue={me.artisan.area_name ?? ''} maxLength={80} />
            </>
          )}
        </ActionForm>
      </Section>
      <Section title="تغيير كلمة المرور">
        <ActionForm action={passwordAction} submit="تغيير كلمة المرور">
          <Input label="كلمة المرور الحالية" name="current_password" type="password" autoComplete="current-password" required />
          <Input label="كلمة المرور الجديدة" name="password" type="password" autoComplete="new-password" minLength={8} required />
          <Input label="تأكيد الجديدة" name="password_confirm" type="password" autoComplete="new-password" required />
        </ActionForm>
      </Section>
      <Section title="الجلسات">
        <form action={logoutAction} className="flex flex-wrap gap-3">
          <Button type="submit" name="scope" value="local">تسجيل الخروج</Button>
          <Button type="submit" name="scope" value="global" variant="outline">الخروج من كل الأجهزة</Button>
        </form>
      </Section>
      <Section title="الخصوصية">
        <p className="mb-3 text-muted">طلب الحذف تراجعه الإدارة قبل التنفيذ.</p>
        <ActionForm action={deletionAction} submit="اطلب حذف حسابي" />
      </Section>
    </>
  )
}
