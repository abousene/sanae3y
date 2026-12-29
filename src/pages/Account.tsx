import { useEffect, useState } from 'react'
import { PageHeader, Section } from '../components/ui'
import { Field, Form, selectClass } from '../components/ui/form'
import { useAuth } from '../features/auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { useGovernorates } from '../lib/useLookup'
import type { Profile } from '../types/database'

type Loaded = { profile: Profile; phone: string }

export function Account() {
  const { session, signOut } = useAuth()
  const userId = session!.user.id
  const governorates = useGovernorates()
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      supabase.from('profiles').select('id, role, full_name, status, governorate_id').eq('id', userId).single(),
      supabase.from('profile_private').select('phone').eq('user_id', userId).single(),
    ]).then(([p, priv]) => {
      if (!active) return
      if (p.error || priv.error) setFailed(true)
      else setData({ profile: p.data, phone: priv.data.phone ?? '' })
    })
    return () => {
      active = false
    }
  }, [userId])

  return (
    <>
      <PageHeader title="حسابي" lead={session!.user.email} />
      <Section>
        {failed || governorates.failed ? (
          <p role="alert">تعذّر تحميل بياناتك. أعد تحميل الصفحة.</p>
        ) : !data || !governorates.data ? (
          <p role="status">جارٍ التحميل…</p>
        ) : (
          <>
            <p className="mb-4 font-semibold">نوع الحساب: {data.profile.role === 'pro' ? 'صنايعي' : 'عميل'}</p>
            {data.profile.status === 'suspended' && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-red-800">حسابك موقوف.</p>}
            <Form
              submit="حفظ"
              onSubmit={async (d) => {
                setSaved(false)
                const full_name = String(d.get('full_name')).trim()
                const phone = String(d.get('phone')).trim()
                const governorate_id = Number(d.get('governorate_id')) || null
                if (full_name.length < 2) return 'اكتب اسمك.'
                if (phone && !/^01[0125]\d{8}$/.test(phone)) return 'رقم الموبايل غير صحيح (11 رقمًا يبدأ بـ 01).'
                // single() تجعل رفض RLS (صفر صفوف) خطأً ظاهرًا
                const p = await supabase.from('profiles').update({ full_name, governorate_id }).eq('id', userId).select('id').single()
                if (p.error) return 'تعذّر الحفظ.'
                const priv = await supabase.from('profile_private').update({ phone: phone || null }).eq('user_id', userId).select('user_id').single()
                if (priv.error) return 'تعذّر حفظ رقم الموبايل.'
                setSaved(true)
              }}
            >
              <Field label="الاسم" name="full_name" defaultValue={data.profile.full_name} maxLength={80} required />
              <Field label="رقم الموبايل (خاص)" name="phone" type="tel" inputMode="numeric" dir="ltr" defaultValue={data.phone} />
              <label className="block font-semibold">
                المحافظة
                <select name="governorate_id" className={selectClass} defaultValue={data.profile.governorate_id ?? ''}>
                  <option value="">اختر المحافظة</option>
                  {governorates.data.map((g) => <option key={g.id} value={g.id}>{g.name_ar}</option>)}
                </select>
              </label>
            </Form>
            {saved && <p role="status" className="mt-3 font-semibold text-brand-700">تم الحفظ.</p>}
          </>
        )}
        <button type="button" onClick={signOut} className="mt-6 min-h-12 rounded-xl border-2 border-brand-700 px-6 font-semibold text-brand-700">
          تسجيل الخروج
        </button>
      </Section>
    </>
  )
}
