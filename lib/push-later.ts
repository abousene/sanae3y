import { after } from 'next/server'
import { apiClient } from '@/lib/supabase/server'
import { flushPush } from '@/services/push'

/** بعد انتهاء الرد: أرسل ما أنشأه هذا الإجراء من إشعارات. */
export function pushLater() {
  after(() => flushPush(apiClient()).catch((e) => console.error('push:', e)))
}
