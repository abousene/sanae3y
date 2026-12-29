export function supabaseConfig() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('إعدادات Supabase ناقصة: راجع .env.example')
  return { url, key }
}

// الجلسة تُقرأ على الخادم فقط، فلا حاجة لأن يقرأها JavaScript في المتصفح.
export const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' }
