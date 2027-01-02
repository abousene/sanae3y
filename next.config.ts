import type { NextConfig } from 'next'

// الصور فقط تأتي من Supabase؛ المتصفح لا يتصل به مباشرة.
// 'unsafe-inline' لأن Next يضع سكربتات داخل الصفحات الثابتة.
const supabase = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : ''
const dev = process.env.NODE_ENV === 'development'
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.supabase.co ${supabase}`.trim(),
  `media-src 'self' blob: https://*.supabase.co ${supabase}`.trim(),
  "font-src 'self'",
  `connect-src 'self'${dev ? ' ws:' : ''}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' },
]

const config: NextConfig = {
  poweredByHeader: false,
  // الصور تُضغط على الهاتف إلى أقل من 600 كيلوبايت قبل الإرسال
  experimental: { serverActions: { bodySizeLimit: '1mb' } },
  // صفحات السياسات القديمة صارت أقسامًا في صفحة الخصوصية
  async redirects() {
    return ['cancellation', 'disputes', 'reviews', 'verification', 'ads', 'data-retention']
      .map((id) => ({ source: `/policies/${id}`, destination: `/privacy#${id}`, permanent: true }))
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default config
