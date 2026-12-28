// اختبار متصفح لناتج Vite. طلبات Supabase تُحاكى هنا، فلا تُنشأ أي بيانات حقيقية.
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const base = 'http://localhost:4173'
const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore', detached: true })
for (let i = 0; ; i++) {
  try {
    await fetch(base)
    break
  } catch (e) {
    if (i > 60) throw e
    await new Promise((r) => setTimeout(r, 500))
  }
}

const fails = []
let checks = 0
const ok = (cond, msg) => {
  checks++
  if (!cond) fails.push(msg)
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const user = { id: '00000000-0000-0000-0000-00000000000a', email: 'test@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
const exp = Math.floor(Date.now() / 1000) + 3600
const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp, role: 'authenticated' })}.sig`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user }

const browser = await chromium.launch()

async function open(width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' })
  const sent = []
  await context.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort())
  await context.route(/\.supabase\.co\//, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const body = req.postDataJSON()
    sent.push({ method: req.method(), path: url.pathname, body })
    const json = (data, status = 200) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(data) })
    const p = url.pathname
    if (p === '/rest/v1/trades') return json([{ id: 1, slug: 'plumbing', name_ar: 'سباكة', description_ar: 'وصف', icon: '🚰' }])
    if (p === '/rest/v1/governorates') return json([{ id: 1, name_ar: 'القاهرة' }])
    if (p === '/rest/v1/profiles') return json(req.method() === 'GET' ? { id: user.id, role: 'pro', full_name: 'اسم الاختبار', status: 'active', governorate_id: null } : { id: user.id })
    if (p === '/rest/v1/profile_private') return json(req.method() === 'GET' ? { phone: null } : { user_id: user.id })
    if (p === '/auth/v1/signup') return json(user)
    if (p === '/auth/v1/token') return body.password === 'right-password' ? json(session) : json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'no' }, 400)
    if (p === '/auth/v1/logout') return route.fulfill({ status: 204, headers })
    return json({ msg: 'unexpected ' + p }, 404)
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => fails.push('JS: ' + e.message))
  return { context, page, sent }
}

const visible = (locator) => locator.waitFor({ timeout: 5000 }).then(() => true, () => false)

try {
  const paths = ['/', '/services', '/how-it-works', '/for-pros', '/about', '/faq', '/contact', '/terms', '/privacy', '/login', '/register', '/forgot-password', '/reset-password', '/nope']
  for (const width of [320, 390, 768, 1280]) {
    const { context, page } = await open(width)
    for (const path of paths) {
      await page.goto(base + path)
      ok(await visible(page.locator('h1')), `${width} ${path}: h1`)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      ok(over <= 0, `${width} ${path}: overflow ${over}`)
    }
    await context.close()
  }

  const { context, page, sent } = await open(390)
  await page.goto(base + '/services')
  ok(await visible(page.getByRole('heading', { name: 'سباكة' })), 'trades from database')

  await page.goto(base + '/account')
  await page.waitForURL('**/login')
  ok(true, 'guard redirects')

  await page.goto(base + '/reset-password')
  ok(await visible(page.getByText('الرابط غير صالح')), 'reset without session')

  await page.goto(base + '/register')
  await page.getByLabel('صنايعي فرد').check()
  await page.getByLabel('الاسم').fill('اسم الاختبار')
  await page.getByLabel('البريد الإلكتروني').fill('test@example.com')
  await page.getByLabel(/^كلمة المرور/).fill('right-password')
  await page.getByLabel('تأكيد كلمة المرور').fill('different-password')
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click()
  ok(await visible(page.getByText('غير متطابقتين')), 'password mismatch')
  ok(!sent.some((s) => s.path === '/auth/v1/signup'), 'no request on mismatch')
  await page.getByLabel('تأكيد كلمة المرور').fill('right-password')
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click()
  ok(await visible(page.getByText('راجع بريدك')), 'check email')
  ok(sent.find((s) => s.path === '/auth/v1/signup')?.body.data.role === 'pro', 'role sent')

  await page.goto(base + '/login')
  await page.getByLabel('البريد الإلكتروني').fill('test@example.com')
  await page.getByLabel('كلمة المرور').fill('wrong')
  await page.getByRole('button', { name: 'دخول' }).click()
  ok(await visible(page.getByText('غير صحيحة')), 'bad login message')
  await page.getByLabel('كلمة المرور').fill('right-password')
  await page.getByRole('button', { name: 'دخول' }).click()
  await page.waitForURL('**/account')
  ok(await visible(page.getByText('نوع الحساب: صنايعي')), 'account loads')

  await page.getByLabel('رقم الموبايل').fill('123')
  await page.getByRole('button', { name: 'حفظ' }).click()
  ok(await visible(page.getByText('رقم الموبايل غير صحيح')), 'phone validation')
  await page.getByLabel('رقم الموبايل').fill('01012345678')
  await page.getByLabel('المحافظة').selectOption('1')
  await page.getByRole('button', { name: 'حفظ' }).click()
  ok(await visible(page.getByText('تم الحفظ')), 'saved')
  ok(sent.some((s) => s.method === 'PATCH' && s.body.phone === '01012345678'), 'phone sent')

  await page.getByRole('button', { name: 'تسجيل الخروج' }).click()
  await page.waitForURL('**/login')
  ok(true, 'sign out')
  await context.close()
} catch (e) {
  fails.push(e.message)
} finally {
  await browser.close()
  process.kill(-server.pid)
}

console.log(`checks: ${checks}, failures: ${fails.length}`)
for (const f of new Set(fails)) console.log(' -', f)
process.exit(fails.length ? 1 : 0)
