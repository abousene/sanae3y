import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { PageHeader } from '@/components/ui/display'
import { sections } from '@/lib/admin'
import { webClient } from '@/lib/supabase/server'
import { myAdmin } from '@/services/admin'

/** للعرض والتوجيه فقط؛ قاعدة البيانات ترفض أي استدعاء دون صلاحية ومصادقة ثنائية. */
export async function requireAdmin(permission?: string) {
  const client = await webClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  const admin = await myAdmin(client)
  if (!admin || (permission && !admin.permissions.includes(permission))) notFound()
  const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if (data?.currentLevel !== 'aal2') redirect('/admin/mfa')
  return { client, admin, uid: user.id }
}

export function AdminHeader({ title, permissions }: { title: string; permissions: string[] }) {
  return (
    <>
      <PageHeader title={title} lead="لوحة الإدارة" />
      <nav aria-label="أقسام الإدارة" className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pt-4">
        {sections.filter(([, , need]) => !need || permissions.includes(need)).map(([href, label]) => (
          <Link key={href} href={href} className="flex min-h-11 items-center rounded-xl border border-brand-100 bg-white px-3 font-semibold hover:bg-brand-50">{label}</Link>
        ))}
      </nav>
    </>
  )
}
