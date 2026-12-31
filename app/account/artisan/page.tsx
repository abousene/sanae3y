import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { captionAction, coverageAction, deletePhotoAction, deleteServiceAction, detailsAction, serviceAction } from '@/app/actions/artisan'
import { ActionForm } from '@/components/action-form'
import { LocationForm } from '@/components/coverage'
import { PhotoForm } from '@/components/photo-form'
import { Button, ButtonLink } from '@/components/ui/button'
import { Alert, PageHeader, Section } from '@/components/ui/display'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/field'
import { mediaUrl } from '@/lib/media'
import { MAX_SERVICES, priceText, priceTypes, weekDays, type PriceType } from '@/lib/profile'
import { webClient } from '@/lib/supabase/server'
import { getArtisan } from '@/services/artisan'
import { listAreas } from '@/services/search'

export const metadata: Metadata = { title: 'الملف المهني', robots: { index: false } }

type Service = { id: string; name: string; description: string | null; price_type: PriceType; price: number | null }

function ServiceFields({ service }: { service?: Service }) {
  return (
    <>
      {service && <input type="hidden" name="id" value={service.id} />}
      <Input label="اسم الخدمة" name="name" defaultValue={service?.name} maxLength={80} required />
      <Select label="نوع السعر" name="price_type" defaultValue={service?.price_type ?? 'inspection'}>
        {Object.entries(priceTypes).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </Select>
      <Input label="السعر الاسترشادي بالجنيه (اختياري)" name="price" type="number" inputMode="decimal" min="1" step="0.01" defaultValue={service?.price ?? ''} />
      <Input label="وصف أو ملاحظات (اختياري)" name="description" defaultValue={service?.description ?? ''} maxLength={300} />
    </>
  )
}

export default async function ArtisanSettings() {
  const supabase = await webClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const me = await getArtisan(supabase, user.id)
  if (!me) redirect('/account')
  const options = await supabase.from('profession_subcategories').select('id, name_ar').eq('profession_id', me.primary_profession_id).order('sort_order')
  if (options.error) throw new Error('تعذّر تحميل التخصصات')
  const chosen = new Set(me.subcategories.map((s) => s.id))
  const [{ governorates, areas }, location] = await Promise.all([
    listAreas(supabase),
    supabase.from('artisan_locations').select('radius_km').eq('artisan_id', user.id).maybeSingle(),
  ])
  if (location.error) throw new Error('تعذّر تحميل الموقع')
  const plan = await supabase.rpc('my_plan')
  const served = new Set(me.areas.map((a) => a.id))
  const extra = new Set(me.extra_governorates.map((g) => g.id))

  return (
    <>
      <PageHeader title="الملف المهني" lead={me.profession?.name_ar} />
      <Section>
        <Alert tone={me.is_published ? 'success' : 'warning'}>{me.is_published ? 'ملفك منشور ويراه الزوار.' : 'ملفك غير منشور، ولا يراه غيرك.'}</Alert>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink href={`/artisans/${user.id}`} variant="outline">معاينة الملف</ButtonLink>
          <ButtonLink href="/account/artisan/verification" variant="outline">توثيق الحساب</ButtonLink>
          <ButtonLink href="/account/artisan/plan" variant="outline">باقتي</ButtonLink>
          <ButtonLink href="/account" variant="outline">رجوع لحسابي</ButtonLink>
        </div>
      </Section>

      <Section title="الصورة الشخصية">
        {me.avatar_path && <img src={mediaUrl(me.avatar_path)} alt="صورتك الحالية" className="mb-3 size-28 rounded-full object-cover" />}
        <PhotoForm kind="avatar" label="اختر صورة شخصية" submit="رفع الصورة الشخصية" />
      </Section>

      <Section title="بيانات المهنة">
        <ActionForm action={detailsAction} submit="حفظ الملف المهني">
          <Textarea label="نبذة عنك" name="bio" defaultValue={me.bio ?? ''} maxLength={1000} />
          <Input label="سنوات الخبرة" name="experience_years" type="number" inputMode="numeric" min="0" max="60" defaultValue={me.experience_years ?? ''} />
          <fieldset>
            <legend className="font-semibold">التخصصات</legend>
            {options.data.length === 0 && <p className="text-muted">لا توجد تخصصات لهذه المهنة.</p>}
            {options.data.map((s) => <Checkbox key={s.id} label={s.name_ar} name="subcategories" value={s.id} defaultChecked={chosen.has(s.id)} />)}
          </fieldset>
          <fieldset>
            <legend className="font-semibold">أيام العمل</legend>
            <div className="grid grid-cols-2">
              {weekDays.map((day, i) => <Checkbox key={day} label={day} name="work_days" value={i} defaultChecked={me.work_days.includes(i)} />)}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Input label="من الساعة" name="work_from" type="time" defaultValue={me.work_from?.slice(0, 5) ?? ''} />
            <Input label="إلى الساعة" name="work_to" type="time" defaultValue={me.work_to?.slice(0, 5) ?? ''} />
          </div>
          <Checkbox label="أستقبل طلبات جديدة" name="accepts_requests" defaultChecked={me.accepts_requests} />
          <Checkbox label="متاح الآن" name="available_now" defaultChecked={me.available_now} />
          <Checkbox label="أستقبل طلبات الطوارئ" name="emergency" defaultChecked={me.emergency} />
          <Checkbox label="انشر ملفي للزوار (الاسم والصور والخدمات، دون رقم الهاتف)" name="is_published" defaultChecked={me.is_published} />
        </ActionForm>
      </Section>

      <Section title="مناطق الخدمة">
        <ActionForm action={coverageAction} submit="حفظ المناطق">
          <fieldset>
            <legend className="font-semibold">المناطق داخل محافظتك</legend>
            {!me.governorate_id && <p className="text-muted">اختر محافظتك من صفحة حسابي أولًا.</p>}
            <div className="grid max-h-72 grid-cols-2 overflow-y-auto">
              {areas.filter((a) => a.governorate_id === me.governorate_id).map((a) => <Checkbox key={a.id} label={a.name_ar} name="areas" value={a.id} defaultChecked={served.has(a.id)} />)}
            </div>
          </fieldset>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold text-brand-700">محافظات أخرى أخدمها</summary>
            <div className="grid grid-cols-2">
              {governorates.filter((g) => g.id !== me.governorate_id).map((g) => <Checkbox key={g.id} label={g.name_ar} name="governorates" value={g.id} defaultChecked={extra.has(g.id)} />)}
            </div>
          </details>
        </ActionForm>
      </Section>

      <Section title="موقعي">
        <p className="mb-3 max-w-md text-muted">يُستخدم لحساب المسافة التقريبية في البحث. لا يظهر موقعك لأحد، ويُحفظ مقربًا إلى نحو كيلومتر.</p>
        <LocationForm saved={Boolean(location.data)} radius={location.data?.radius_km ?? 20} />
      </Section>

      <Section title={`خدماتي (${me.services.length} من ${MAX_SERVICES})`}>
        <ul className="mb-6 max-w-md space-y-3">
          {me.services.map((s) => (
            <li key={s.id} className="rounded-2xl border border-brand-100 bg-white p-4">
              <p className="font-semibold">{s.name}</p>
              <p className="text-muted">{priceText(s.price_type, s.price)}</p>
              <details className="my-2">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold text-brand-700">تعديل</summary>
                <ActionForm action={serviceAction} submit="حفظ التعديل"><ServiceFields service={s} /></ActionForm>
              </details>
              <form action={deleteServiceAction}>
                <input type="hidden" name="id" value={s.id} />
                <Button type="submit" variant="outline">حذف الخدمة</Button>
              </form>
            </li>
          ))}
        </ul>
        <h3 className="mb-3 text-lg font-semibold">إضافة خدمة</h3>
        <ActionForm key={me.services.length} action={serviceAction} submit="إضافة الخدمة"><ServiceFields /></ActionForm>
      </Section>

      <Section title={`معرض أعمالي (${me.portfolio.length} من ${plan.data?.photo_limit ?? 12})`}>
        <ul className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {me.portfolio.map((item, i) => (
            <li key={item.id} className="space-y-3 rounded-2xl border border-brand-100 bg-white p-3">
              <img src={mediaUrl(item.image_path)} alt={item.caption ?? 'صورة عمل'} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
              <ActionForm action={captionAction} submit="حفظ الوصف">
                <input type="hidden" name="id" value={item.id} />
                <Input label="الوصف" name="caption" defaultValue={item.caption ?? ''} maxLength={200} />
                {i > 0 && <Checkbox label="اجعلها أول صورة" name="first" />}
              </ActionForm>
              <form action={deletePhotoAction}>
                <input type="hidden" name="id" value={item.id} />
                <Button type="submit" variant="outline" className="w-full">حذف الصورة</Button>
              </form>
            </li>
          ))}
        </ul>
        <PhotoForm kind="work" label="اختر صورة من أعمالك" submit="إضافة للمعرض" />
      </Section>
    </>
  )
}
