import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cookieOptions, supabaseConfig } from './config'

/** عميل الموقع: الجلسة في الكوكيز. */
export async function webClient() {
  const store = await cookies()
  const { url, key } = supabaseConfig()
  return createServerClient(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options)
        } catch {
          // Server Components لا تكتب الكوكيز؛ proxy.ts يتولى التجديد.
        }
      },
    },
  })
}

/** عميل الـ API (تطبيقات الهاتف): رمز Bearer دون تخزين. */
export function apiClient(token?: string) {
  const { url, key } = supabaseConfig()
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
  })
}
