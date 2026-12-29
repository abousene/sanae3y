import type { Metadata } from 'next'
import { Button } from '@/components/ui/button'
import { Alert, Badge, Card, EmptyState, PageHeader, Section, Spinner } from '@/components/ui/display'
import { Input, Select } from '@/components/ui/field'
import { Modal } from '@/components/ui/modal'

export const metadata: Metadata = { title: 'نظام التصميم', robots: { index: false } }

export default function DesignSystem() {
  return (
    <>
      <PageHeader title="نظام التصميم" lead="مرجع داخلي للمكونات." />
      <Section title="الأزرار">
        <div className="flex flex-wrap gap-3">
          <Button>أساسي</Button>
          <Button variant="accent">مميز</Button>
          <Button variant="outline">ثانوي</Button>
          <Button disabled>معطل</Button>
          <Modal trigger="افتح النافذة" title="نافذة منبثقة">محتوى النافذة.</Modal>
        </div>
      </Section>
      <Section title="الحقول">
        <div className="grid max-w-md gap-3">
          <Input label="حقل نص" placeholder="اكتب هنا" />
          <Select label="قائمة"><option>خيار</option></Select>
        </div>
      </Section>
      <Section title="التنبيهات والحالات">
        <div className="space-y-3">
          <Alert>معلومة</Alert>
          <Alert tone="success">نجاح</Alert>
          <Alert tone="warning">تحذير</Alert>
          <Alert tone="danger">خطأ</Alert>
          <Badge tone="success">موثق</Badge> <Badge tone="warning">ترويج</Badge>
          <Card title="بطاقة">وصف قصير.</Card>
          <Spinner />
          <EmptyState title="لا توجد بيانات" />
        </div>
      </Section>
    </>
  )
}
