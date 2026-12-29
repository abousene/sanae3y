import { governorates } from '@/lib/governorates'
import { professions } from '@/lib/professions'
import { Button } from './ui/button'
import { Select } from './ui/field'

// نموذج GET عادي: يعمل حتى دون JavaScript.
export function SearchForm({ profession = '', governorate = '' }: { profession?: string; governorate?: string }) {
  return (
    <form action="/search" role="search" className="grid gap-3 rounded-2xl bg-white p-4 text-ink shadow-lg md:grid-cols-4 md:items-end">
      <Select label="المهنة" name="profession" defaultValue={profession} key={`p-${profession}`}>
        <option value="">كل المهن</option>
        {professions.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
      </Select>
      <Select label="المحافظة" name="governorate" defaultValue={governorate} key={`g-${governorate}`}>
        <option value="">كل المحافظات</option>
        {governorates.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
      </Select>
      <Select label="المنطقة" disabled>
        <option>تُتاح تدريجيًا</option>
      </Select>
      <Button type="submit" variant="accent">بحث</Button>
    </form>
  )
}
