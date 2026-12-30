import { cookies } from 'next/headers'
import { webClient } from '@/lib/supabase/server'
import { unreadCounts } from '@/services/chat'

// للعرض في الترويسة فقط؛ الصلاحيات تُفحص في الصفحات وقاعدة البيانات.
export async function GET() {
  const signedIn = (await cookies()).getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name) && c.value)
  const counts = signedIn ? await unreadCounts(await webClient()) : { messages: 0, notifications: 0 }
  return Response.json({ signedIn, ...counts }, { headers: { 'Cache-Control': 'no-store' } })
}
