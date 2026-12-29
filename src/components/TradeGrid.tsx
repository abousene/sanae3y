import { useTrades } from '../lib/useLookup'
import { Card } from './ui'

export function TradeGrid() {
  const { data, failed } = useTrades()
  if (failed) return <p role="alert">تعذّر تحميل قائمة الخدمات. تأكد من الاتصال وأعد المحاولة.</p>
  if (!data) return <p role="status">جارٍ التحميل…</p>
  if (data.length === 0) return <p>لا توجد خدمات بعد.</p>
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {data.map((t) => <Card key={t.slug} title={t.name_ar} icon={t.icon}>{t.description_ar}</Card>)}
    </div>
  )
}
