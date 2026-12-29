'use client'

import Link from 'next/link'
import { useState } from 'react'
import { registerAction } from '@/app/actions/auth'
import { ActionForm } from '@/components/action-form'
import { Input, Select } from '@/components/ui/field'
import { governorates } from '@/lib/governorates'
import { professions } from '@/lib/professions'

export function RegisterForm() {
  const [role, setRole] = useState('customer')
  return (
    <ActionForm action={registerAction} submit="إنشاء الحساب">
      <fieldset>
        <legend className="font-semibold">نوع الحساب (لا يمكن تغييره لاحقًا)</legend>
        {[['customer', 'عميل أبحث عن صنايعي'], ['artisan', 'صنايعي فرد']].map(([value, label]) => (
          <label key={value} className="mt-2 flex min-h-12 items-center gap-3 rounded-xl border border-brand-100 bg-white px-3">
            <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      <Input label="الاسم الكامل" name="full_name" autoComplete="name" maxLength={80} required />
      <Input label="رقم الموبايل" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="01XXXXXXXXX" required />
      <Input label="البريد الإلكتروني (اختياري)" name="email" type="email" autoComplete="email" dir="ltr" />
      {role === 'artisan' && (
        <>
          <Select label="المهنة الأساسية" name="profession" required defaultValue="">
            <option value="" disabled>اختر المهنة</option>
            {professions.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </Select>
          <Select label="المحافظة" name="governorate" required defaultValue="">
            <option value="" disabled>اختر المحافظة</option>
            {governorates.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
          </Select>
          <Input label="المنطقة (اختياري)" name="area" maxLength={80} />
        </>
      )}
      <Input label="كلمة المرور (8 أحرف على الأقل)" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <Input label="تأكيد كلمة المرور" name="password_confirm" type="password" autoComplete="new-password" required />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="terms" className="mt-2 size-5" required />
        <span>أوافق على <Link href="/terms" className="underline">الشروط</Link> و<Link href="/privacy" className="underline">سياسة الخصوصية</Link></span>
      </label>
    </ActionForm>
  )
}
