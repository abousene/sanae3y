import { notificationNames, noticeHref } from '@/lib/chat'
import { webClient } from '@/lib/supabase/server'
import { listNotifications } from '@/services/chat'

/** نص آخر إشعار غير مقروء لعامل الخدمة. دون جلسة: نص عام. */
export async function GET() {
  let notice = { body: 'عندك إشعار جديد', url: '/notifications' }
  const client = await webClient()
  if ((await client.auth.getUser()).data.user) {
    const latest = (await listNotifications(client)).notices.find((n) => !n.read_at)
    if (latest) notice = { body: notificationNames[latest.type] ?? notice.body, url: noticeHref(latest) }
  }
  return Response.json(notice, { headers: { 'Cache-Control': 'no-store' } })
}
