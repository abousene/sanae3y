import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { PageHeader, Section } from '../components/ui'
import { Field, Form } from '../components/ui/form'
import { useAuth } from '../features/auth/AuthProvider'
import { authError } from '../features/auth/errors'
import { supabase } from '../lib/supabase'

const text = (d: FormData, k: string) => String(d.get(k) ?? '').trim()
const password = (d: FormData, k = 'password') => String(d.get(k) ?? '')

const email = <Field label="البريد الإلكتروني" name="email" type="email" autoComplete="email" dir="ltr" required />
const newPassword = (
  <>
    <Field label="كلمة المرور (8 أحرف على الأقل)" name="password" type="password" autoComplete="new-password" minLength={8} required />
    <Field label="تأكيد كلمة المرور" name="confirm" type="password" autoComplete="new-password" required />
  </>
)

export function Login() {
  const { session } = useAuth()
  if (session) return <Navigate to="/account" replace />
  return (
    <>
      <PageHeader title="تسجيل الدخول" />
      <Section>
        <Form
          submit="دخول"
          onSubmit={async (d) => {
            const { error } = await supabase.auth.signInWithPassword({ email: text(d, 'email'), password: password(d) })
            if (error) return authError(error)
          }}
        >
          {email}
          <Field label="كلمة المرور" name="password" type="password" autoComplete="current-password" required />
        </Form>
        <p className="mt-4 flex flex-wrap gap-4 font-semibold text-brand-700">
          <Link to="/forgot-password">نسيت كلمة المرور؟</Link>
          <Link to="/register">إنشاء حساب جديد</Link>
        </p>
      </Section>
    </>
  )
}

export function Register() {
  const { session } = useAuth()
  const [sent, setSent] = useState(false)
  if (session) return <Navigate to="/account" replace />
  return (
    <>
      <PageHeader title="حساب جديد" />
      <Section>
        {sent ? (
          <p role="status" className="font-semibold">راجع بريدك الإلكتروني واضغط رابط التأكيد، ثم سجّل الدخول.</p>
        ) : (
          <Form
            submit="إنشاء الحساب"
            onSubmit={async (d) => {
              const name = text(d, 'full_name')
              if (name.length < 2) return 'اكتب اسمك.'
              if (password(d) !== password(d, 'confirm')) return 'كلمتا المرور غير متطابقتين.'
              const { data, error } = await supabase.auth.signUp({
                email: text(d, 'email'),
                password: password(d),
                options: { data: { full_name: name, role: text(d, 'role') }, emailRedirectTo: `${location.origin}/account` },
              })
              if (error) return authError(error)
              if (!data.session) setSent(true)
            }}
          >
            <fieldset>
              <legend className="font-semibold">نوع الحساب (لا يمكن تغييره لاحقًا)</legend>
              {[['client', 'عميل أبحث عن صنايعي'], ['pro', 'صنايعي فرد']].map(([value, label]) => (
                <label key={value} className="mt-2 flex min-h-12 items-center gap-3 rounded-xl border border-brand-100 bg-white px-3">
                  <input type="radio" name="role" value={value} required />
                  {label}
                </label>
              ))}
            </fieldset>
            <Field label="الاسم" name="full_name" autoComplete="name" maxLength={80} required />
            {email}
            {newPassword}
            <p className="text-muted">
              بإنشاء الحساب توافق على <Link to="/terms" className="underline">الشروط</Link> و<Link to="/privacy" className="underline">الخصوصية</Link>.
            </p>
          </Form>
        )}
      </Section>
    </>
  )
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false)
  return (
    <>
      <PageHeader title="استعادة كلمة المرور" />
      <Section>
        {sent ? (
          <p role="status" className="font-semibold">إن كان البريد مسجلًا فستصلك رسالة بها رابط الاستعادة.</p>
        ) : (
          <Form
            submit="أرسل الرابط"
            onSubmit={async (d) => {
              const { error } = await supabase.auth.resetPasswordForEmail(text(d, 'email'), { redirectTo: `${location.origin}/reset-password` })
              if (error) return authError(error)
              setSent(true)
            }}
          >
            {email}
          </Form>
        )}
      </Section>
    </>
  )
}

export function ResetPassword() {
  const { session, loading } = useAuth()
  const [done, setDone] = useState(false)
  return (
    <>
      <PageHeader title="كلمة مرور جديدة" />
      <Section>
        {loading ? (
          <p role="status">جارٍ التحميل…</p>
        ) : done ? (
          <p role="status" className="font-semibold">تم تغيير كلمة المرور. <Link to="/account" className="underline">إلى حسابي</Link></p>
        ) : !session ? (
          <p>الرابط غير صالح أو انتهى. <Link to="/forgot-password" className="underline">اطلب رابطًا جديدًا</Link></p>
        ) : (
          <Form
            submit="حفظ"
            onSubmit={async (d) => {
              if (password(d) !== password(d, 'confirm')) return 'كلمتا المرور غير متطابقتين.'
              const { error } = await supabase.auth.updateUser({ password: password(d) })
              if (error) return authError(error)
              setDone(true)
            }}
          >
            {newPassword}
          </Form>
        )}
      </Section>
    </>
  )
}
