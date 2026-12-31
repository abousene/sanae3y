import type { Metadata } from 'next'
import { Button } from '@/components/ui/button'
import { Card, Section } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { governorates } from '@/lib/governorates'
import { professions } from '@/lib/professions'
import { cairoDate } from '@/lib/requests'
import { query } from '@/services/admin'
import { AdminHeader, requireAdmin } from '../guard'

export const metadata: Metadata = { title: 'التقارير', robots: { index: false } }

type Named = { name: string; n: number }
type Report = {
  new_customers: number; new_artisans: number; requests: number; completed: number; cancelled: number; avg_quotes: number
  professions: Named[]; governorates: Named[]; top_rated: Named[]
}
type Params = { from?: string; to?: string; governorate?: string; profession?: string }

const date = (v: string | undefined, fallback: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') && !Number.isNaN(Date.parse(v!)) ? v! : fallback)

export default async function Analytics({ searchParams }: { searchParams: Promise<Params> }) {
  const { client, admin } = await requireAdmin('reports.read')
  const p = await searchParams
  const from = date(p.from, cairoDate(-30))
  const to = date(p.to, cairoDate())
  const valid = from <= to && Date.parse(to) - Date.parse(from) <= 731 * 86400_000
  const r = valid ? await query<Report>(client, 'admin_report', { p_from: from, p_to: to, p_governorate: p.governorate ?? '', p_profession: p.profession ?? '' }) : null

  const list = (title: string, items: Named[]) => (
    <Card title={title}>
      {items.length ? <ol className="list-inside list-decimal">{items.map((x, i) => <li key={i}>{x.name}: {x.n}</li>)}</ol> : 'لا بيانات'}
    </Card>
  )

  return (
    <>
      <AdminHeader title="التقارير" permissions={admin.permissions} />
      <Section>
        <form className="grid max-w-2xl gap-3 md:grid-cols-2">
          <Input label="من" name="from" type="date" defaultValue={from} />
          <Input label="إلى" name="to" type="date" defaultValue={to} />
          <Select label="المحافظة" name="governorate" defaultValue={p.governorate ?? ''}>
            <option value="">كل المحافظات</option>
            {governorates.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
          </Select>
          <Select label="المهنة" name="profession" defaultValue={p.profession ?? ''}>
            <option value="">كل المهن</option>
            {professions.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
          </Select>
          <Button type="submit">عرض التقرير</Button>
        </form>
      </Section>
      {r && (
        <Section>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {([['عملاء جدد', r.new_customers], ['صنايعية جدد', r.new_artisans], ['طلبات جديدة', r.requests], ['مكتملة منها', r.completed],
              ['ملغاة منها', r.cancelled], ['نسبة الإتمام', r.requests ? `${Math.round((r.completed / r.requests) * 100)}%` : '—'], ['متوسط العروض للطلب', r.avg_quotes]] as const)
              .map(([label, value]) => <Card key={label} title={label}><span className="text-2xl font-extrabold text-ink">{value}</span></Card>)}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {list('أكثر المهن طلبًا', r.professions)}
            {list('أكثر المحافظات نشاطًا', r.governorates)}
            {list('الأعلى تقييمًا (كل الفترات)', r.top_rated)}
          </div>
        </Section>
      )}
      {!valid && <Section><p role="alert">الفترة غير صحيحة (حتى سنتين).</p></Section>}
    </>
  )
}
