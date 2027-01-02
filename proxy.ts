import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cookieOptions, supabaseConfig } from './lib/supabase/config'

// يجدد جلسة Supabase قبل عرض الصفحات المحمية.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const { url, key } = supabaseConfig()
  const supabase = createServerClient(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
      },
    },
  })
  await supabase.auth.getUser()
  return response
}

export const config = { matcher: ['/', '/services/:path*', '/community/:path*', '/add/:path*', '/account/:path*', '/artisans/:path*', '/categories/:path*', '/search', '/requests/:path*', '/messages/:path*', '/notifications', '/favorites', '/admin/:path*', '/login', '/register'] }
