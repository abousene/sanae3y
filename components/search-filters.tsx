'use client'

import { useState } from 'react'
import type { Filters } from '@/lib/search'
import { sorts } from '@/lib/search'
import { Button } from './ui/button'
import { Checkbox, Input, Select } from './ui/field'

type Props = {
  filters: Filters
  professions: { slug: string; name: string }[]
  governorates: { id: number; slug: string; name_ar: string }[]
  areas: { id: number; name_ar: string; governorate_id: number }[]
  subcategories: { id: number; name_ar: string; profession: string }[]
}

// نموذج GET: الفلاتر تظهر في الرابط فيمكن مشاركته. JavaScript يضيف القوائم المترابطة والموقع.
export function SearchFilters({ filters: f, professions, governorates, areas, subcategories }: Props) {
  const [profession, setProfession] = useState(f.profession?.slug ?? '')
  const [governorate, setGovernorate] = useState(f.governorate?.slug ?? '')
  const [position, setPosition] = useState(f.lat !== undefined ? { lat: f.lat, lng: f.lng! } : null)
  const [sort, setSort] = useState<string>(f.sort)
  const [message, setMessage] = useState('')
  const governorateId = governorates.find((g) => g.slug === governorate)?.id

  function locate() {
    setMessage('جارٍ تحديد موقعك…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ lat: Math.round(coords.latitude * 100) / 100, lng: Math.round(coords.longitude * 100) / 100 })
        setSort('near')
        setMessage('')
      },
      () => setMessage('تعذّر تحديد الموقع. يمكنك البحث بالمحافظة والمنطقة.'),
      { timeout: 10000 },
    )
  }

  return (
    <form action="/search" role="search" className="space-y-3 rounded-2xl bg-white p-4 text-ink shadow-lg">
      <div className="grid gap-3 md:grid-cols-4">
        <Select label="المهنة" name="profession" value={profession} onChange={(e) => setProfession(e.target.value)}>
          <option value="">كل المهن</option>
          {professions.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </Select>
        <Select label="التخصص" name="subcategory" key={`s-${profession}`} defaultValue={f.subcategory ?? ''} disabled={!profession}>
          <option value="">كل التخصصات</option>
          {subcategories.filter((s) => s.profession === profession).map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
        </Select>
        <Select label="المحافظة" name="governorate" value={governorate} onChange={(e) => setGovernorate(e.target.value)}>
          <option value="">كل المحافظات</option>
          {governorates.map((g) => <option key={g.id} value={g.slug}>{g.name_ar}</option>)}
        </Select>
        <Select label="المنطقة" name="area" key={`a-${governorate}`} defaultValue={f.area ?? ''} disabled={!governorateId}>
          <option value="">كل المناطق</option>
          {areas.filter((a) => a.governorate_id === governorateId).map((a) => <option key={a.id} value={a.id}>{a.name_ar}</option>)}
        </Select>
      </div>

      {position && (
        <>
          <input type="hidden" name="lat" value={position.lat} />
          <input type="hidden" name="lng" value={position.lng} />
        </>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <Button variant="outline" onClick={locate}>{position ? 'تحديث موقعي' : 'استخدم موقعي'}</Button>
        {position && <Button variant="outline" onClick={() => { setPosition(null); setSort('') }}>إلغاء الموقع</Button>}
        {position && <Input label="أقصى مسافة (كم)" name="max_km" type="number" min="1" max="1000" inputMode="numeric" defaultValue={f.maxKm ?? ''} />}
      </div>
      <p role="status" className="text-muted">{message || (position ? 'تم تحديد موقعك التقريبي. المسافات تقديرية.' : '')}</p>

      <details open={Boolean(f.minYears || f.maxPrice || f.available || f.accepting || f.emergency || f.minRating || f.verified)}>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-brand-700">فلاتر أكثر</summary>
        <div className="grid gap-3 md:grid-cols-2">
          <Input label="أقل سنوات خبرة" name="min_years" type="number" min="1" max="60" inputMode="numeric" defaultValue={f.minYears ?? ''} />
          <Input label="أقصى سعر يبدأ منه (ج.م)" name="max_price" type="number" min="1" inputMode="numeric" defaultValue={f.maxPrice ?? ''} />
          <Select label="أقل تقييم" name="min_rating" defaultValue={f.minRating ?? ''}>
            <option value="">أي تقييم</option>
            {[4, 3, 2].map((n) => <option key={n} value={n}>{n} نجوم فأعلى</option>)}
          </Select>
          <Checkbox label="الموثقون فقط" name="verified" defaultChecked={f.verified} />
          <Checkbox label="متاح الآن" name="available" defaultChecked={f.available} />
          <Checkbox label="يستقبل طلبات جديدة" name="accepting" defaultChecked={f.accepting} />
          <Checkbox label="يستقبل الطوارئ" name="emergency" defaultChecked={f.emergency} />
        </div>
      </details>

      <div className="grid gap-3 md:grid-cols-2 md:items-end">
        <Select label="الترتيب" name="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
          {Object.entries(sorts).filter(([v]) => v !== 'near' || position).map(([v, name]) => <option key={v} value={v}>{name}</option>)}
        </Select>
        <Button type="submit" variant="accent">بحث</Button>
      </div>
    </form>
  )
}
