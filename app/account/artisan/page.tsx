import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { captionAction, coverageAction, deletePhotoAction, deleteServiceAction, detailsAction, serviceAction } from '@/app/actions/artisan'
import { ActionForm } from '@/components/action-form'
import { LocationForm } from '@/components/coverage'
import { PhotoForm } from '@/components/photo-form'
import { Avatar } from '@/components/avatar'
import { ShareButton } from '@/components/share-button'
import { ButtonLink } from '@/components/ui/button'
import { Alert, Section } from '@/components/ui/display'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit'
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

  const steps = [
    { ok: Boolean(me.avatar_path), href: '#photo', todo: 'أضف صورتك الشخصية' },
    { ok: Boolean(me.bio), href: '#details', todo: 'اكتب نبذة عنك' },
    { ok: served.size > 0, href: '#areas', todo: 'حدد المناطق التي تخدمها' },
    { ok: me.services.length > 0, href: '#services', todo: 'أضف خدمة وسعرها' },
    { ok: me.portfolio.length > 0, href: '#work', todo: 'أضف صورة من أعمالك' },
    { ok: me.is_published, href: '#details', todo: 'انشر ملفك' },
  ]
  const done = steps.filter((x) => x.ok).length

  return (
    <>
      <div className="bg-brand-700 text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-6">
          <Avatar path={me.avatar_path} name={me.full_name} className="size-20 text-3xl" />
          <div>
            <h1 className="text-2xl font-extrabold">الملف المهني</h1>
            <p className="text-brand-100">{me.profession?.name_ar}</p>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        <Alert tone={me.is_published ? 'success' : 'warning'}>{me.is_published ? 'ملفك منشور ويراه الزوار.' : 'ملفك غير منشور، ولا يراه غيرك.'}</Alert>
        {done < steps.length && (
          <div className="rounded-2xl border border-brand-100 bg-white p-4">
            <p className="font-extrabold">اكتمال ملفك: {done} من {steps.length}</p>
            <div aria-hidden="true" className="my-2 h-2 rounded-full bg-brand-100"><div className="h-full rounded-full bg-accent-400" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
            <ul>
              {steps.filter((x) => !x.ok).map((x) => <li key={x.todo}><a href={x.href} className="flex min-h-11 items-center font-semibold text-brand-700">+ {x.todo}</a></li>)}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/artisans/${user.id}`}>معاينة الملف</ButtonLink>
          {me.is_published && <ShareButton path={`/artisans/${user.id}`} text={`${me.full_name} — ${me.profession?.name_ar ?? 'صنايعي'} على صنايعي`} label="شارك ملفك" />}
          <ButtonLink href="/account" variant="outline">رجوع لحسابي</ButtonLink>
        </div>
      </div>
      <nav aria-label="أقسام الملف" className="sticky top-16 z-10 mt-4 border-y border-brand-100 bg-white">
        <ul tabIndex={0} className="mx-auto flex max-w-2xl gap-2 overflow-x-auto px-4 py-2 text-sm font-bold">
          {[['#photo', 'الصورة'], ['#details', 'البيانات'], ['#areas', 'المناطق'], ['#services', 'الخدمات'], ['#work', 'المعرض']].map(([href, label]) => (
            <li key={href}><a href={href} className="flex min-h-11 items-center whitespace-nowrap rounded-full bg-brand-50 px-4 text-brand-700">{label}</a></li>
          ))}
        </ul>
      </nav>

      <Section id="photo" title="الصورة الشخصية">
        {me.avatar_path
          ? <img src={mediaUrl(me.avatar_path)} alt="صورتك الحالية" className="mb-3 size-28 rounded-full object-cover shadow" />
          : <p className="mb-3 max-w-md font-semibold">صورتك تظهر للعملاء بجانب اسمك في الصفحة الرئيسية والبحث.</p>}
        <PhotoForm kind="avatar" label="اختر صورة شخصية" submit="رفع الصورة الشخصية" />
      </Section>

      <Section id="details" title="بيانات المهنة">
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

      <Section id="areas" title="مناطق الخدمة">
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

      <Section id="services" title={`خدماتي (${me.services.length} من ${MAX_SERVICES})`}>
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
                <SubmitButton variant="outline">حذف الخدمة</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
        <h3 className="mb-3 text-lg font-semibold">إضافة خدمة</h3>
        <ActionForm key={me.services.length} action={serviceAction} submit="إضافة الخدمة"><ServiceFields /></ActionForm>
      </Section>

      <Section id="work" title={`معرض أعمالي (${me.portfolio.length} من ${plan.data?.photo_limit ?? 12})`}>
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
                <SubmitButton variant="outline" className="w-full">حذف الصورة</SubmitButton>
              </form>
            </li>
          ))}
        </ul>
        <PhotoForm kind="work" label="اختر صورة من أعمالك" submit="إضافة للمعرض" />
      </Section>
    </>
  )
}
