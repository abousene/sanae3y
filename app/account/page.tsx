import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { deletionAction, logoutAction, passwordAction, profileAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Avatar } from '@/components/avatar'
import { Menu, MenuLink, MenuPanel } from '@/components/menu'
import { Alert, Section } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit'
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

  const admin = await myAdmin(supabase)
  const avatar = me.artisan ? (await supabase.from('artisan_profiles').select('avatar_path').eq('user_id', me.id).maybeSingle()).data?.avatar_path ?? null : null

  return (
    <div className="pb-8">
      <div className="bg-brand-700 text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-6">
          <Avatar path={avatar} name={me.full_name} className="size-20 text-3xl" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold">{me.full_name}</h1>
            <p className="text-brand-100">نوع الحساب: {me.role === 'artisan' ? 'صنايعي' : 'عميل'}</p>
            <p className="text-brand-100"><bdi dir="ltr">{me.phone ?? '—'}</bdi></p>
          </div>
        </div>
      </div>
      {me.status === 'suspended' && <Section><Alert tone="danger">حسابك موقوف، ولا يمكن تعديل بياناته.</Alert></Section>}

      {me.artisan && (
        <Menu title="شغلي">
          <MenuLink href="/account/artisan" icon="briefcase" title="تعديل الملف المهني" hint="الصورة والنبذة والخدمات ومعرض الأعمال" />
          <MenuLink href="/account/artisan/verification" icon="shield" title="توثيق الحساب" hint="علامة «موثق» بجانب اسمك" />
          <MenuLink href={`/artisans/${me.id}/card`} icon="share" title="كارت QR" hint="اطبعه أو ابعته لزبائنك" />
          <MenuLink href="/account/artisan/plan" icon="star" title="باقتي" />
        </Menu>
      )}
      <Menu title="نشاطي">
        <MenuLink href="/requests" icon="list" title={me.artisan ? 'طلبات العملاء وعروضي' : 'طلبات الخدمة'} />
        <MenuLink href="/messages" icon="chat" title="الرسائل" />
        {!me.artisan && <MenuLink href="/favorites" icon="heart" title="المفضلة" />}
        <MenuLink href="/notifications" icon="bell" title="الإشعارات وإعداداتها" />
      </Menu>
      {admin && (
        <Menu title="الإدارة">
          <MenuLink href="/admin" icon="settings" title="لوحة الإدارة" />
        </Menu>
      )}

      <Menu title="الإعدادات">
        <MenuPanel icon="user" title="بياناتي">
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
        </MenuPanel>
        <MenuPanel icon="lock" title="كلمة المرور">
          <ActionForm action={passwordAction} submit="تغيير كلمة المرور">
            <Input label="كلمة المرور الحالية" name="current_password" type="password" autoComplete="current-password" required />
            <Input label="كلمة المرور الجديدة" name="password" type="password" autoComplete="new-password" minLength={8} required />
            <Input label="تأكيد الجديدة" name="password_confirm" type="password" autoComplete="new-password" required />
          </ActionForm>
        </MenuPanel>
        <MenuPanel icon="device" title="تسجيل الخروج والأجهزة">
          <form action={logoutAction} className="flex flex-wrap gap-3">
            <SubmitButton name="scope" value="local">تسجيل الخروج</SubmitButton>
            <SubmitButton name="scope" value="global" variant="outline">الخروج من كل الأجهزة</SubmitButton>
          </form>
        </MenuPanel>
        <MenuPanel icon="shield" title="الخصوصية وحذف الحساب">
          <p className="mb-3 text-muted">طلب الحذف تراجعه الإدارة قبل التنفيذ.</p>
          <ActionForm action={deletionAction} submit="اطلب حذف حسابي" />
        </MenuPanel>
      </Menu>
    </div>
  )
}
