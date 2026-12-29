# خطة التنفيذ

لا تبدأ مرحلة قبل مراجعة السابقة. كل مرحلة في فرع مستقل ثم Pull Request.

## المرحلة 1 — الأساس والصفحات العامة
- الإعداد: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.env.example`, `wrangler.jsonc`
- PWA: `public/manifest.webmanifest`, `public/sw.js`, `public/icons/*`
- `src/{main,App,routes}.tsx`, `src/lib/*`, `src/styles/index.css`
- `src/components/{layout,ui}/*`, `src/pages/*`, `src/data/trades.ts`

**معيار القبول:** كل الروابط تعمل، RTL سليم، لا تمرير أفقي على الهاتف.

## المرحلة 2 — Supabase والحسابات
- `supabase/config.toml`
- `supabase/migrations/0001_accounts.sql`, `0002_lookups.sql`, `0003_rls.sql`
- `supabase/seed.sql` (المحافظات والمهن فقط، لا أشخاص)
- `src/lib/supabase.ts`, `src/types/database.ts`
- `src/features/auth/{AuthProvider,RequireAuth,RequireRole}.tsx`
- `src/pages/{Login,Register,ResetPassword,Account}.tsx`
- `supabase/tests/rls_accounts.test.sql`

**معيار القبول:** مستخدم لا يقرأ ولا يعدّل بيانات غيره، ولا يغيّر دوره.

## المرحلة 3 — ملفات الصنايعية والتوثيق
- `migrations/0004_pros.sql`, `0005_storage.sql`
- `src/features/pros/*`, `src/pages/pro/{Setup,Profile,Verification}.tsx`, `src/pages/{Pros,ProDetails}.tsx`

## المرحلة 4 — الطلبات والعروض والتقييم
- `migrations/0006_requests.sql`, `0007_rpc.sql`
- `src/features/{requests,offers,reviews}/*`, `src/pages/requests/*`

## المرحلة 5 — المحادثة والإشعارات
- `migrations/0008_chat_notifications.sql`, `supabase/functions/notify/index.ts`
- `src/features/{chat,notifications}/*`, `src/pages/{Messages,Notifications}.tsx`

## المرحلة 6 — لوحة الإدارة
- `migrations/0009_admin.sql`, `src/features/admin/*`, `src/pages/admin/*`

## المرحلة 7 — الإطلاق
- مراجعة أمنية، اختبارات E2E في `tests/`، `.github/workflows/ci.yml`، الأداء، المراجعة القانونية، النشر على Cloudflare.

## لاحقًا — Android وiOS
- `capacitor.config.ts`, `android/`, `ios/`, وإشعارات Push.
