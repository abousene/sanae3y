'use client'

import { useState } from 'react'
import { createRequestAction } from '@/app/actions/requests'
import { times, urgencies } from '@/lib/requests'
import { ActionForm } from './action-form'
import { Checkbox, Input, Select, Textarea } from './ui/field'

type Props = {
  today: string
  target?: { id: string; profession: string }
  professions: { slug: string; name: string }[]
  governorates: { id: number; slug: string; name_ar: string }[]
  areas: { id: number; name_ar: string; governorate_id: number }[]
  subcategories: { id: number; name_ar: string; profession: string }[]
  home: string
}

export function RequestForm({ today, target, professions, governorates, areas, subcategories, home }: Props) {
  const [profession, setProfession] = useState(target?.profession ?? '')
  const [governorate, setGovernorate] = useState(home)
  const governorateId = governorates.find((g) => g.slug === governorate)?.id

  return (
    <ActionForm action={createRequestAction} submit="إرسال الطلب">
      {target && <input type="hidden" name="artisan" value={target.id} />}
      <Input label="عنوان الطلب" name="title" minLength={5} maxLength={100} required />
      {target && <input type="hidden" name="profession" value={target.profession} />}
      <Select label="المهنة" name={target ? undefined : 'profession'} value={profession} onChange={(e) => setProfession(e.target.value)} disabled={Boolean(target)} required>
        <option value="">اختر المهنة</option>
        {professions.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
      </Select>
      <Select label="التخصص (اختياري)" name="subcategory" key={`s-${profession}`} disabled={!profession}>
        <option value="">بدون تحديد</option>
        {subcategories.filter((s) => s.profession === profession).map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
      </Select>
      <Textarea label="وصف المشكلة أو الخدمة" name="description" minLength={10} maxLength={2000} required />
      <Select label="المحافظة" name="governorate" value={governorate} onChange={(e) => setGovernorate(e.target.value)} required>
        <option value="">اختر المحافظة</option>
        {governorates.map((g) => <option key={g.id} value={g.slug}>{g.name_ar}</option>)}
      </Select>
      <Select label="المنطقة (اختياري)" name="area" key={`a-${governorate}`} disabled={!governorateId}>
        <option value="">بدون تحديد</option>
        {areas.filter((a) => a.governorate_id === governorateId).map((a) => <option key={a.id} value={a.id}>{a.name_ar}</option>)}
      </Select>
      <Input label="العنوان بالتفصيل (يظهر للصنايعي المختار فقط)" name="address" maxLength={300} />
      <Input label="تاريخ الخدمة (اختياري)" name="preferred_date" type="date" min={today} />
      <Select label="الوقت المفضل" name="preferred_time">
        {Object.entries(times).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </Select>
      <Select label="درجة الاستعجال" name="urgency">
        {Object.entries(urgencies).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </Select>
      <Input label="الميزانية التقديرية بالجنيه (اختياري)" name="budget" type="number" min="1" inputMode="numeric" />
      {!target && (
        <div>
          <Checkbox label="اعرض الطلب في الصفحة الرئيسية" name="public" defaultChecked />
          <p className="text-sm text-muted">يظهر للجميع: اسمك الأول، عنوان الطلب ووصفه، المهنة والمنطقة والميزانية. لا يظهر رقمك ولا عنوانك ولا الصور.</p>
        </div>
      )}
      <Checkbox label="احفظ كمسودة دون نشر" name="draft" />
    </ActionForm>
  )
}
