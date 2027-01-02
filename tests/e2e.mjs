// اختبار متصفح على ناتج البناء الحقيقي (next start).
import AxeBuilder from '@axe-core/playwright'
import { execSync, spawn } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { chromium } from 'playwright'

const base = 'http://localhost:3000'
const server = spawn('npx', ['next', 'start', '-p', '3000'], { stdio: 'inherit', detached: true })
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

const pages = ['/', '/search', '/categories', '/categories/plumber', '/community', '/services', '/how-it-works', '/about', '/contact', '/faq', '/terms', '/privacy', '/login', '/register', '/forgot-password', '/design-system', '/offline']
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })

const seen = (locator) => locator.waitFor({ timeout: 10000 }).then(() => true, () => false)

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.on('pageerror', (e) => fails.push(`JS: ${e.message}`))
  page.on('console', (m) => m.text().includes('Content Security Policy') && fails.push(`CSP: ${m.text().slice(0, 200)}`))
  return { context, page }
}

async function fillRegister(page, { role, phone, password = 'password-123' }) {
  await page.goto(base + '/register', { waitUntil: 'networkidle' })
  await page.getByLabel(role).check()
  await page.getByLabel('الاسم الكامل').fill('اسم الاختبار')
  await page.getByLabel('رقم الموبايل').fill(phone)
  await page.getByLabel(/^كلمة المرور/).fill(password)
  await page.getByLabel('تأكيد كلمة المرور').fill(password)
  await page.getByRole('checkbox').check()
}

async function signIn(page, phone, password) {
  await page.goto(base + '/login', { waitUntil: 'networkidle' })
  await page.getByLabel('رقم الموبايل أو البريد').fill(phone)
  await page.getByLabel('كلمة المرور').fill(password)
  await page.getByRole('button', { name: 'دخول' }).click()
}

const audit = async (page, name) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  ok(violations.length === 0, `a11y ${name}: ${violations.map((v) => `${v.id}(${v.nodes[0].target})`)}`)
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name} overflow`)
}

// رمز TOTP كما يولده تطبيق المصادقة
function totp(secret) {
  let bits = ''
  for (const ch of secret.replace(/=/g, '')) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5, '0')
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)))
  const h = createHmac('sha1', key).update(counter).digest()
  const o = h[h.length - 1] & 15
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0')
}

// لوحة الإدارة: أول مدير يُضاف من قاعدة البيانات مباشرة كما في الإنتاج
async function adminPanel(p) {
  ok((await p.goto(base + '/admin')).status() === 404, 'non-admin gets 404')
  ok((await p.goto(base + '/admin/mfa')).status() === 404, 'non-admin no mfa page')
  execSync(`docker exec supabase_db_sanae3y psql -v ON_ERROR_STOP=1 -U postgres -c "insert into public.admin_users (user_id, role_code) select user_id, 'super_admin' from public.profile_private where phone = '01112345678'"`)
  await p.goto(base + '/account', { waitUntil: 'networkidle' })
  await p.getByRole('link', { name: 'لوحة الإدارة' }).click()
  await p.waitForURL('**/admin/mfa')
  await p.goto(base + '/admin/users')
  ok(p.url().endsWith('/admin/mfa'), 'mfa required')
  await p.getByRole('button', { name: 'ابدأ الإعداد' }).click()
  const secret = await p.getByTestId('secret').textContent()
  await audit(p, 'mfa')
  await p.getByLabel('رمز من تطبيق المصادقة').fill(totp(secret))
  await p.getByRole('button', { name: 'تأكيد الرمز' }).click()
  await p.waitForURL('**/admin')
  ok(await seen(p.getByText('دورك: مدير عام')), 'dashboard')
  await audit(p, 'admin home')

  await p.goto(base + '/admin/verifications', { waitUntil: 'networkidle' })
  ok(await seen(p.getByText('محمد أحمد علي حسن')), 'pending verification')
  const doc = await p.getByRole('img', { name: 'وجه البطاقة' }).getAttribute('src')
  ok(doc.includes('token=') && (await fetch(doc)).status === 200, 'admin sees identity via signed url')
  await audit(p, 'admin verifications')
  await p.getByLabel('القرار').selectOption('verified')
  await p.getByRole('button', { name: 'حفظ القرار' }).click()
  ok(await seen(p.getByText('لا طلبات بانتظار المراجعة')), 'verification approved')
  ok((await fetch(doc, { cache: 'no-store' })).status !== 200, 'identity file deleted')
  await p.goto(base + '/search?verified=1')
  ok(await seen(p.getByText('★ 4.0 (1)')), 'verified artisan in filter')

  await p.goto(base + '/admin/moderation', { waitUntil: 'networkidle' })
  ok(await seen(p.getByText('الصور لا تخص هذا الصنايعي')), 'complaint listed')
  await audit(p, 'admin moderation')
  await p.getByLabel('الحالة').selectOption('resolved')
  await p.getByRole('button', { name: 'تحديث البلاغ' }).click()
  ok(await seen(p.getByText('لا بلاغات مفتوحة')), 'complaint resolved')

  await p.goto(base + '/admin/users?q=01012345678', { waitUntil: 'networkidle' })
  await p.getByText('إيقاف الحساب').click()
  await p.getByLabel('السبب (يُسجل)').fill('اختبار إيقاف الحساب')
  await p.getByRole('button', { name: 'تأكيد الإيقاف' }).click()
  ok(await seen(p.getByText('موقوف', { exact: true })), 'user suspended')
  await audit(p, 'admin users')
  await p.getByText('إعادة التفعيل').click()
  await p.getByLabel('السبب (يُسجل)').fill('انتهى الاختبار')
  await p.getByRole('button', { name: 'تأكيد التفعيل' }).click()
  ok(await p.getByText('موقوف', { exact: true }).waitFor({ state: 'detached', timeout: 10000 }).then(() => true, () => false), 'user reactivated')

  for (const [path, text] of [['disputes', 'لا نزاعات مفتوحة'], ['requests', 'تسريب في الحمام'], ['analytics', 'نسبة الإتمام'], ['admins', 'إضافة أو تعديل مشرف'], ['logs', 'verification_verified']]) {
    await p.goto(`${base}/admin/${path}`, { waitUntil: 'networkidle' })
    ok(await seen(p.getByText(text).first()), `admin ${path}`)
    await audit(p, `admin ${path}`)
  }
  // الاشتراكات: مقفلة افتراضيًا، ثم تفعيل ومنح اشتراك مدفوع
  await p.goto(base + '/search?profession=plumber')
  ok(await seen(p.getByRole('link', { name: /اسم معدل|اسم الاختبار/ })), 'listed before billing')
  ok((await p.getByText('إعلان', { exact: true }).count()) === 0, 'no ads while locked')
  await p.goto(base + '/admin/billing', { waitUntil: 'networkidle' })
  ok(await seen(p.getByText('الباقات مقفلة: الكل مجاني')), 'billing locked')
  await audit(p, 'admin billing')
  await p.getByText('المميزة', { exact: true }).first().click()
  const pro = p.locator('details[open]')
  await pro.getByLabel('السعر الشهري بالجنيه').fill('100')
  await pro.getByLabel('السعر السنوي بالجنيه').fill('1000')
  await pro.getByRole('button', { name: 'حفظ الباقة' }).click()
  ok(await seen(p.getByText('حُفظت الباقة.')), 'plan saved')
  await p.getByText('تفعيل الباقات المدفوعة').click()
  await p.getByRole('button', { name: 'تأكيد', exact: true }).click()
  ok(await seen(p.getByText('الباقات المدفوعة مفعّلة.')), 'billing enabled')
  await p.getByLabel('رقم موبايل الصنايعي').fill('01012345678')
  await p.getByLabel('المبلغ المستلم (صفر = منحة)').fill('100')
  await p.getByLabel('طريقة الدفع').selectOption('cash')
  await p.getByLabel('رقم العملية أو الإيصال').fill('R-100')
  await p.getByRole('button', { name: 'تسجيل الاشتراك' }).click()
  ok(await seen(p.getByText('سُجّل الاشتراك.')), 'subscription recorded')
  ok(await seen(p.getByText('R-100')), 'payment listed')
  await audit(p, 'admin billing with data')
  await p.goto(base + '/search?profession=plumber')
  ok(await seen(p.getByText('إعلان', { exact: true })), 'featured labelled as ad')
  await p.goto(base)
  ok(await seen(p.getByRole('heading', { name: 'الصنايعية المميزون' })), 'home featured when promoted')
  ok(await seen(p.getByRole('heading', { name: 'الأعلى تقييمًا' })), 'home top rated')

  const a = await newPage()
  await signIn(a.page, '01012345678', 'new-password-456')
  await a.page.waitForURL('**/account')
  await a.page.goto(base + '/account/artisan/plan', { waitUntil: 'networkidle' })
  ok(await seen(a.page.getByText('باقتك: المميزة')), 'artisan sees plan')
  ok(await seen(a.page.getByText('حد صور المعرض: 30')), 'pro photo limit')
  await audit(a.page, 'my plan')
  console.log(`SHOT:plan:${(await a.page.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)

  await p.goto(base + '/admin/billing', { waitUntil: 'networkidle' })
  await p.getByText('قفل الباقات المدفوعة').click()
  await p.getByRole('button', { name: 'تأكيد', exact: true }).click()
  ok(await seen(p.getByText('الباقات مقفلة: الكل مجاني')), 'billing locked again')
  await a.page.reload({ waitUntil: 'networkidle' })
  ok(await seen(a.page.getByText('كل المميزات مجانية حاليًا')), 'all free for artisan')
  await a.context.close()

  await p.goto(base + '/admin', { waitUntil: 'networkidle' })
  console.log(`SHOT:admin:${(await p.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)
}

// دورة الطلب كاملة: عميل ينشئ، صنايعي يعرض، عميل يقبل
async function requests(artisan) {
  const c = await newPage()
  const p = c.page
  await fillRegister(p, { role: 'عميل أبحث عن صنايعي', phone: '01512345678' })
  await p.getByRole('button', { name: 'إنشاء الحساب' }).click()
  await p.waitForURL('**/account')
  await p.goto(base + '/requests/new', { waitUntil: 'networkidle' })
  await p.getByLabel('عنوان الطلب').fill('تسريب في الحمام')
  await p.locator('select[name=profession]').selectOption('plumber')
  await p.getByLabel('وصف المشكلة أو الخدمة').fill('يوجد تسريب مياه تحت الحوض')
  await p.locator('select[name=governorate]').selectOption('giza')
  await p.locator('select[name=area]').selectOption({ label: 'الهرم' })
  await p.getByLabel(/^العنوان بالتفصيل/).fill('شارع الاختبار 5')
  await audit(p, 'new request')
  await p.getByRole('button', { name: 'إرسال الطلب' }).click()
  await p.waitForURL(/\/requests\/[0-9a-f-]{36}$/)
  const url = p.url()
  const png = await p.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 600
    canvas.getContext('2d').fillRect(0, 0, 300, 300)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await p.getByLabel(/^أضف صورة توضيحية/).setInputFiles({ name: 'leak.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await p.getByRole('button', { name: 'رفع صورة الطلب' }).click()
  ok(await seen(p.getByRole('img', { name: 'صورة الطلب 1' })), 'request photo')
  const photo = await p.getByRole('img', { name: 'صورة الطلب 1' }).getAttribute('src')
  ok(photo.includes('token='), 'photo url is signed')
  ok((await fetch(photo.replace(/\/sign\//, '/public/').split('?')[0])).status !== 200, 'request photo not public')

  await artisan.goto(base + '/requests', { waitUntil: 'networkidle' })
  await artisan.getByRole('link', { name: /تسريب في الحمام/ }).click()
  await artisan.waitForURL('**/requests/*')
  ok(await seen(artisan.getByRole('img', { name: 'صورة الطلب 1' })), 'artisan sees photo')
  ok(!(await artisan.content()).includes('شارع الاختبار'), 'address hidden before acceptance')
  await artisan.getByLabel('السعر بالجنيه').fill('300')
  await artisan.getByLabel('وصف العمل وما يشمله').fill('كشف وإصلاح التسريب بالكامل')
  await artisan.getByRole('button', { name: 'إرسال العرض' }).click()
  ok(await seen(artisan.getByText('بانتظار العميل')), 'quote sent')
  await audit(artisan, 'artisan request view')

  await p.goto(url, { waitUntil: 'networkidle' })
  ok(await seen(p.getByText('300 ج.م')), 'customer sees quote')
  ok(!(await p.content()).includes('01012345678'), 'artisan phone hidden before acceptance')
  await audit(p, 'customer request view')
  await p.getByRole('button', { name: 'قبول العرض' }).click()
  ok(await seen(p.getByRole('heading', { name: 'الصنايعي المختار' })), 'accepted')
  ok(await seen(p.getByText('01012345678')), 'artisan phone after acceptance')
  console.log(`SHOT:request:${(await p.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)

  await artisan.reload({ waitUntil: 'networkidle' })
  ok(await seen(artisan.getByText('شارع الاختبار 5')), 'winner sees address')
  ok(await seen(artisan.getByText('01512345678')), 'winner sees phone')

  // التنفيذ والنزاع
  ok(await seen(p.getByRole('banner').getByRole('link', { name: 'حسابي' })), 'header knows session')
  await artisan.getByRole('button', { name: 'تأكيد الاتفاق' }).click()
  ok(await seen(artisan.getByRole('button', { name: 'بدأت العمل' })), 'agreed')
  await artisan.getByLabel('تحديد موعد التنفيذ').fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10))
  await artisan.getByRole('button', { name: 'حفظ الموعد' }).click()
  ok(await seen(artisan.getByText(/موعد التنفيذ:/)), 'scheduled')
  await artisan.getByRole('button', { name: 'بدأت العمل' }).click()
  ok(await seen(artisan.getByRole('button', { name: 'أنهيت العمل' })), 'started')

  await p.reload({ waitUntil: 'networkidle' })
  await p.getByText('عندي مشكلة وأريد فتح نزاع').click()
  await p.getByLabel('اشرح المشكلة').fill('الصنايعي تأخر عن الموعد المتفق')
  await p.getByRole('button', { name: 'فتح النزاع' }).click()
  ok(await seen(p.getByRole('heading', { name: 'النزاعات' })), 'dispute opened')
  await p.getByLabel(/^أضف صورة كدليل/).setInputFiles({ name: 'e.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await p.getByRole('button', { name: 'رفع الدليل' }).click()
  ok(await seen(p.getByRole('img', { name: 'دليل 1' })), 'evidence uploaded')

  await artisan.reload({ waitUntil: 'networkidle' })
  ok(await seen(artisan.getByRole('img', { name: 'دليل 1' })), 'other party sees evidence')
  await artisan.getByLabel('ردك').fill('كان هناك عطل في الطريق')
  await artisan.getByRole('button', { name: 'إضافة رد' }).click()
  ok(await seen(artisan.getByText('كان هناك عطل في الطريق').first()), 'reply added')
  await audit(artisan, 'dispute view')

  await p.reload({ waitUntil: 'networkidle' })
  await p.getByRole('button', { name: 'سحب النزاع' }).click()
  ok(await seen(p.getByText('مغلق', { exact: true })), 'dispute withdrawn')
  await artisan.reload({ waitUntil: 'networkidle' })
  await artisan.getByRole('button', { name: 'أنهيت العمل' }).click()
  ok(await seen(artisan.getByText('بانتظار تأكيد العميل')), 'completed')
  await p.reload({ waitUntil: 'networkidle' })
  await p.getByRole('button', { name: 'تأكيد الاستلام' }).click()
  ok(await seen(p.getByText('انتهى الطلب')), 'closed')

  // المحادثة والإشعارات
  await p.getByRole('button', { name: 'مراسلة' }).first().click()
  await p.waitForURL(/\/messages\/[0-9a-f-]{36}$/)
  const chat = p.url()
  await p.getByLabel('رسالتك').fill('شكرا على الشغل')
  await p.getByRole('button', { name: 'إرسال', exact: true }).click()
  ok(await seen(p.getByText(/✓ أُرسلت/)), 'message sent')
  await artisan.goto(base + '/requests', { waitUntil: 'networkidle' })
  ok(await seen(artisan.getByRole('banner').getByRole('link', { name: /الرسائل: 1/ })), 'header unread messages')
  await artisan.goto(base + '/messages', { waitUntil: 'networkidle' })
  await audit(artisan, 'messages')
  await artisan.getByRole('link', { name: /شكرا على الشغل/ }).click()
  await artisan.waitForURL('**/messages/*')
  ok(await seen(p.getByText(/✓✓ قُرئت/)), 'read receipt arrives live')
  await artisan.getByLabel('رسالتك').fill('تحت أمرك في أي وقت')
  await artisan.getByRole('button', { name: 'إرسال', exact: true }).click()
  ok(await seen(p.getByText('تحت أمرك في أي وقت')), 'reply arrives without reload')
  ok((await p.getByLabel('رسالتك').inputValue()) === '', 'composer empty')
  // التحديث لا يعتمد على إعادة طلب الصفحة
  const blockPage = (route) => (route.request().headers().rsc ? route.abort() : route.continue())
  await p.route('**/messages/**', blockPage)
  await artisan.getByLabel('رسالتك').fill('أنا في الطريق')
  await artisan.getByRole('button', { name: 'إرسال', exact: true }).click()
  ok(await seen(p.getByText('أنا في الطريق')), 'message appears without page refetch')
  await p.unroute('**/messages/**', blockPage)
  await p.getByRole('button', { name: 'إرسال صورة' }).click()
  await p.getByLabel('صورة للمحادثة').setInputFiles({ name: 'c.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await p.getByRole('button', { name: 'إرسال الصورة' }).click()
  ok(await seen(p.getByRole('img', { name: 'صورة مرسلة' })), 'chat photo')
  ok(await seen(artisan.getByRole('img', { name: 'صورة مرسلة' })), 'chat photo arrives')
  await audit(p, 'chat')
  console.log(`SHOT:chat:${(await p.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')}`)

  await artisan.getByLabel('خيارات المحادثة').click()
  await artisan.getByRole('button', { name: 'تأكيد الحظر' }).click()
  ok(await seen(artisan.getByText('المراسلة محظورة.')), 'blocked')
  await p.goto(chat, { waitUntil: 'networkidle' })
  ok(await seen(p.getByText('المراسلة محظورة.')), 'other side blocked')

  await p.goto(base + '/notifications', { waitUntil: 'networkidle' })
  ok(await seen(p.getByRole('link', { name: /وصلك عرض سعر/ })), 'notification listed')
  await audit(p, 'notifications')
  await p.getByRole('button', { name: 'تعليم الكل كمقروء' }).click()
  ok(await p.getByRole('button', { name: 'تعليم الكل كمقروء' }).waitFor({ state: 'detached', timeout: 10000 }).then(() => true, () => false), 'marked read')
  await p.getByText('إعدادات الإشعارات').click()
  await p.getByLabel('الرسائل الجديدة').uncheck()
  await p.getByRole('button', { name: 'حفظ الإعدادات' }).click()
  await p.getByText('حُفظت الإعدادات.').waitFor()
  await p.reload({ waitUntil: 'networkidle' })
  ok(!(await p.getByLabel('الرسائل الجديدة').isChecked()), 'setting saved')

  // التقييم والمفضلة والتوثيق
  await p.goto(url, { waitUntil: 'networkidle' })
  for (const label of ['التقييم العام', 'جودة العمل', 'الالتزام بالموعد', 'التعامل', 'القيمة مقابل السعر']) await p.getByLabel(label).selectOption('4')
  await p.getByLabel('تعليقك (اختياري)').fill('شغل نظيف وفي الموعد')
  await p.getByRole('button', { name: 'إرسال التقييم' }).click()
  ok(await seen(p.getByRole('button', { name: 'تعديل التقييم' })), 'review saved')
  await audit(p, 'review form')
  const artisanUrl = base + (await p.locator('a[href^="/artisans/"]').first().getAttribute('href'))
  await p.goto(artisanUrl, { waitUntil: 'networkidle' })
  ok(await seen(p.getByText('★ 4.0 (1)')), 'rating shown')
  ok(await seen(p.getByText('شغل نظيف وفي الموعد')), 'review public')
  await p.getByRole('button', { name: '♡ حفظ في المفضلة' }).click()
  ok(await seen(p.getByRole('button', { name: 'إزالة من المفضلة' })), 'favorited')
  await artisan.goto(artisanUrl, { waitUntil: 'networkidle' })
  await artisan.getByLabel(/^ردك/).fill('تشرفت بالعمل معك')
  await artisan.getByRole('button', { name: 'إرسال الرد' }).click()
  ok(await seen(artisan.getByText('رد الصنايعي:')), 'reply published')
  await audit(artisan, 'reviews')
  await p.goto(base + '/favorites', { waitUntil: 'networkidle' })
  ok(await seen(p.getByRole('link', { name: /اسم الاختبار/ })), 'favorites list')
  await audit(p, 'favorites')
  await p.goto(base + '/search?min_rating=4&sort=rating')
  ok(await seen(p.getByText('★ 4.0 (1)')), 'search by rating')
  await p.goto(base + '/search?verified=1')
  ok(await seen(p.getByText('لا توجد نتائج مطابقة')), 'verified filter')

  await artisan.goto(base + '/account/artisan/verification', { waitUntil: 'networkidle' })
  await artisan.getByLabel(/^الاسم رباعي/).fill('محمد أحمد علي حسن')
  await artisan.getByRole('button', { name: 'بدء طلب التوثيق' }).click()
  for (const label of ['وجه البطاقة', 'ظهر البطاقة']) {
    await artisan.getByLabel(label, { exact: true }).setInputFiles({ name: 'id.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
    await artisan.getByRole('button', { name: `رفع ${label}` }).click()
    ok(await seen(artisan.getByText(`✓ رُفع: ${label}`)), `uploaded ${label}`)
  }
  await audit(artisan, 'verification')
  await artisan.getByRole('button', { name: 'إرسال للمراجعة' }).click()
  ok(await seen(artisan.getByText('طلبك قيد المراجعة')), 'verification sent')

  await p.goto(url, { waitUntil: 'networkidle' })
  const profileLink = await p.locator('a[href^="/artisans/"]').first().getAttribute('href')
  await p.goto(base + profileLink, { waitUntil: 'networkidle' })
  await p.getByText('الإبلاغ عن هذا الملف').click()
  await p.getByLabel('التفاصيل').fill('الصور لا تخص هذا الصنايعي')
  await p.getByRole('button', { name: 'إرسال البلاغ' }).click()
  ok(await seen(p.getByText('وصل بلاغك')), 'complaint filed')

  await community(p, artisan, png, chat)

  const login = await (await fetch(`${base}/api/v1/auth/login`, { method: 'POST', body: JSON.stringify({ identifier: '01512345678', password: 'password-123' }) })).json()
  const headers = { Authorization: `Bearer ${login.data?.access_token}` }
  const mine = await (await fetch(base + '/api/v1/requests', { headers })).json()
  ok(mine.data?.length === 2 && mine.data.some((r) => r.status === 'closed'), 'api my requests')
  ok((await fetch(base + '/api/v1/requests')).status === 401, 'api requests need auth')
  const talks = await (await fetch(base + '/api/v1/conversations', { headers })).json()
  ok(talks.data?.length === 1, 'api conversations')
  const history = await (await fetch(`${base}/api/v1/conversations/${talks.data?.[0]?.id}/messages`, { headers })).json()
  ok(history.data?.messages.length === 4, 'api messages')
  ok((await (await fetch(base + '/api/v1/notifications', { headers })).json()).data?.notices.length > 0, 'api notifications')
  ok((await fetch(base + '/api/v1/conversations')).status === 401, 'api chat needs auth')
  ok((await (await fetch(base + '/api/v1/favorites', { headers })).json()).data?.length === 1, 'api favorites')
  ok((await (await fetch(`${base}/api/v1/artisans/${artisanUrl.split('/').pop()}/reviews`)).json()).data?.[0]?.stars === 4, 'api reviews')

  // الطوارئ برسالة صوتية حقيقية من ميكروفون المتصفح التجريبي
  await p.context().grantPermissions(['microphone'])
  await p.goto(base, { waitUntil: 'networkidle' })
  await p.getByRole('link', { name: '🚨 طوارئ دلوقتي' }).click()
  await p.waitForURL('**/emergency')
  await p.locator('select[name=profession]').selectOption('plumber')
  await p.locator('select[name=governorate]').selectOption('giza')
  await p.getByRole('button', { name: /ابدأ التسجيل/ }).click()
  await p.getByRole('button', { name: /إيقاف التسجيل/ }).waitFor()
  await p.waitForTimeout(2000)
  await p.getByRole('button', { name: /إيقاف التسجيل/ }).click()
  ok(await seen(p.getByLabel('تسجيلك')), 'recorded')
  await audit(p, 'emergency')
  console.log(`SHOT:emergency:${(await p.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)
  await p.getByRole('button', { name: '🚨 أرسل طلب الطوارئ' }).click()
  await p.waitForURL(/\/requests\/[0-9a-f-]{36}/).catch(async (e) => {
    console.log('DEBUG emergency', p.url(), (await p.locator('main').innerText()).slice(0, 1500), await p.evaluate(() => [...document.querySelectorAll(':invalid')].map((x) => `${x.tagName} ${x.name}`).join()))
    throw e
  })
  ok(!p.url().includes('voice=failed'), 'voice uploaded')
  ok(await seen(p.getByText('وصل تنبيه الطوارئ إلى 1')), 'emergency alerted')
  const voice = await p.getByLabel('رسالة صوتية من العميل').getAttribute('src')
  ok(voice.includes('token='), 'voice url is signed')
  ok((await fetch(voice)).status === 200, 'voice readable')
  ok((await fetch(voice.replace(/\/sign\//, '/public/').split('?')[0])).status !== 200, 'voice not public')
  await artisan.goto(base + '/notifications', { waitUntil: 'networkidle' })
  await artisan.getByRole('link', { name: /طلب طوارئ قريب منك/ }).first().click()
  await artisan.waitForURL('**/requests/*')
  ok(await seen(artisan.getByLabel('رسالة صوتية من العميل')), 'artisan hears voice')
  await c.context.close()
}

// المنشورات والمجتمع: خدمة، طلب عام، سؤال وتعليق وإشعار وبلاغ
async function community(p, artisan, png, chat) {
  await artisan.goto(base + '/add', { waitUntil: 'networkidle' })
  await audit(artisan, 'add chooser')
  await artisan.getByRole('link', { name: /^خدمة/ }).click()
  await artisan.waitForURL('**/add/service')
  await artisan.getByLabel('عنوان الخدمة').fill('تأسيس وصيانة السباكة')
  await artisan.getByLabel('وصف الخدمة').fill('كشف تسريبات وتأسيس كامل بضمان')
  await artisan.getByLabel(/^السعر يبدأ من/).fill('200')
  await artisan.getByLabel('صورة (اختياري)').setInputFiles({ name: 's.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await audit(artisan, 'new service')
  await artisan.getByRole('button', { name: 'نشر', exact: true }).click()
  await artisan.waitForURL('**/services')
  ok(await seen(artisan.getByRole('img', { name: 'تأسيس وصيانة السباكة' })), 'service with photo')

  await p.goto(base + '/requests/new', { waitUntil: 'networkidle' })
  await p.getByLabel('عنوان الطلب').fill('محتاج سباك للمطبخ')
  await p.locator('select[name=profession]').selectOption('plumber')
  await p.getByLabel('وصف المشكلة أو الخدمة').fill('تغيير خلاط المطبخ ووصلاته')
  await p.locator('select[name=governorate]').selectOption('giza')
  await p.getByLabel(/^العنوان بالتفصيل/).fill('عنوان خاص جدا 7')
  await p.getByRole('button', { name: 'إرسال الطلب' }).click()
  await p.waitForURL(/\/requests\/[0-9a-f-]{36}$/)
  ok(await seen(p.getByRole('button', { name: 'إخفاء من الصفحة الرئيسية' })), 'request shown publicly')

  const visitor = await newPage()
  await visitor.page.goto(base, { waitUntil: 'networkidle' })
  ok(await seen(visitor.page.getByRole('heading', { name: 'محتاج سباك للمطبخ' })), 'home request')
  ok(await seen(visitor.page.getByRole('heading', { name: 'تأسيس وصيانة السباكة' })), 'home offer')
  ok(!(await visitor.page.content()).includes('عنوان خاص جدا'), 'address never public')
  await audit(visitor.page, 'home with posts')
  console.log(`SHOT:feed:${(await visitor.page.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)

  await p.goto(base + '/add/post', { waitUntil: 'networkidle' })
  await p.getByLabel('اكتب هنا').fill('كلمني على 01012345678')
  await p.getByRole('button', { name: 'نشر', exact: true }).click()
  ok(await seen(p.getByText(/لا تكتب رقم هاتف في المحتوى العام/)), 'phone blocked')
  await p.goto(base + '/add/post', { waitUntil: 'networkidle' })
  await p.getByLabel('العنوان (اختياري)').fill('رطوبة في الحائط')
  await p.getByLabel('اكتب هنا').fill('ما أفضل طريقة لعلاج رطوبة الحائط؟')
  await audit(p, 'new post')
  await p.getByRole('button', { name: 'نشر', exact: true }).click()
  await p.waitForURL(/\/community\/[0-9a-f-]{36}$/)
  const post = p.url()

  // المحظور لا يرى منشورات من حظره، ثم يُلغى الحظر
  ok((await artisan.goto(post)).status() === 404, 'blocked user cannot see post')
  await artisan.goto(chat, { waitUntil: 'networkidle' })
  await artisan.getByLabel('خيارات المحادثة').click()
  await artisan.getByRole('button', { name: 'تأكيد إلغاء الحظر' }).click()
  ok(await seen(artisan.getByLabel('رسالتك')), 'unblocked')
  await artisan.goto(post, { waitUntil: 'networkidle' })
  await artisan.getByLabel('تعليقك').fill('اعزل الحائط أولا ثم ادهن')
  await artisan.getByRole('button', { name: 'تعليق', exact: true }).click()
  ok(await seen(artisan.getByText('اعزل الحائط أولا ثم ادهن')), 'comment added')
  await audit(artisan, 'post page')

  await p.goto(base + '/notifications', { waitUntil: 'networkidle' })
  ok(await seen(p.getByRole('link', { name: /تعليق جديد على منشورك/ })), 'comment notification')
  ok(await seen(p.getByRole('button', { name: 'فعّل الإشعارات' })), 'push toggle')
  const latest = await p.evaluate(() => fetch('/api/push/latest').then((r) => r.json()))
  ok(latest.body === 'تعليق جديد على منشورك' && latest.url.startsWith('/community/'), 'push text for owner')
  ok((await (await fetch(base + '/api/push/latest')).json()).url === '/notifications', 'push text generic for visitor')
  await audit(p, 'notifications')
  console.log(`SHOT:notifications:${(await p.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')}`)
  await p.getByRole('link', { name: /تعليق جديد على منشورك/ }).click()
  await p.waitForURL(post)

  await artisan.getByText('إبلاغ', { exact: true }).first().click()
  await artisan.getByLabel('سبب البلاغ').first().fill('محتوى للاختبار')
  await artisan.getByRole('button', { name: 'إرسال البلاغ' }).first().click()
  ok(await seen(artisan.getByText('وصل بلاغك وسنراجعه.')), 'post reported')

  await visitor.page.goto(base + '/community', { waitUntil: 'networkidle' })
  ok(await seen(visitor.page.getByRole('link', { name: '1 تعليق' })), 'community list')
  await visitor.page.evaluate(() => { window.shared = null; navigator.share = async (d) => { window.shared = d } })
  await visitor.page.getByRole('button', { name: 'مشاركة' }).first().click()
  const shared = await visitor.page.evaluate(() => window.shared)
  ok(shared?.url.includes('/community/') && shared.text.includes('رطوبة'), 'share post')
  await audit(visitor.page, 'community')
  console.log(`SHOT:community:${(await visitor.page.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')}`)
  await visitor.context.close()
}

// الملف المهني والمعرض، برفع حقيقي إلى Storage المحلي
async function professional(page) {
  await page.goto(base + '/account/artisan', { waitUntil: 'networkidle' })
  const publicUrl = base + (await page.getByRole('link', { name: 'معاينة الملف' }).getAttribute('href'))
  const visitor = await newPage()
  ok((await visitor.page.goto(publicUrl)).status() === 404, 'unpublished profile hidden')

  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 2000
    c.height = 1500
    const x = c.getContext('2d')
    x.fillStyle = '#0f4c5c'
    x.fillRect(0, 0, 2000, 1500)
    return c.toDataURL('image/png').split(',')[1]
  })
  const file = { name: 'work.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }
  await page.getByLabel('اختر صورة شخصية').setInputFiles(file)
  await page.getByRole('button', { name: 'رفع الصورة الشخصية' }).click()
  ok(await seen(page.getByAltText('صورتك الحالية')), 'avatar uploaded')

  await page.getByLabel('نبذة عنك').fill('سباك خبرة في التأسيس')
  await page.getByLabel('سنوات الخبرة').fill('7')
  await page.getByLabel('تأسيس سباكة').check()
  await page.getByLabel('الأحد').check()
  await page.getByLabel(/^انشر ملفي/).check()
  await page.getByRole('button', { name: 'حفظ الملف المهني' }).click()
  ok(await seen(page.getByText('ملفك منشور')), 'published')

  await page.getByLabel('اسم الخدمة').fill('كشف تسريب')
  await page.getByLabel('نوع السعر').selectOption('from')
  await page.getByLabel(/^السعر الاسترشادي/).fill('150')
  await page.getByRole('button', { name: 'إضافة الخدمة' }).click()
  ok(await seen(page.getByText('يبدأ من: 150 ج.م')), 'service added')

  await page.getByLabel('اختر صورة من أعمالك').setInputFiles(file)
  await page.getByLabel('وصف العمل (اختياري)').fill('حمام جديد')
  await page.getByRole('button', { name: 'إضافة للمعرض' }).click()
  ok(await seen(page.getByRole('img', { name: 'حمام جديد' })), 'portfolio uploaded')
  await audit(page, 'artisan settings')

  ok((await visitor.page.goto(publicUrl)).status() === 200, 'published profile visible')
  for (const text of ['سباك خبرة في التأسيس', 'كشف تسريب', 'تأسيس سباكة']) ok(await seen(visitor.page.getByText(text).first()), `public shows ${text}`)
  ok(!(await visitor.page.content()).includes('01012345678'), 'phone not public')
  const image = await visitor.page.getByRole('img', { name: 'حمام جديد' }).getAttribute('src')
  const stored = await fetch(image)
  ok(stored.status === 200 && stored.headers.get('content-type') === 'image/jpeg', 'stored as jpeg')
  await audit(visitor.page, 'public profile')
  console.log(`SHOT:profile:${(await visitor.page.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)
  await visitor.page.goto(publicUrl + '/card', { waitUntil: 'networkidle' })
  const card = visitor.page.getByRole('img', { name: /برمز QR/ })
  ok(await seen(card), 'qr card drawn')
  ok((await card.getAttribute('src')).startsWith('data:image/png'), 'qr card is png')
  await audit(visitor.page, 'qr card')
  console.log(`SHOT:card:${(await visitor.page.screenshot({ type: 'jpeg', quality: 55, fullPage: true })).toString('base64')}`)

  // الصفحة الرئيسية: بيانات حقيقية، ولا أقسام فارغة، ولا دعوة تسجيل لمن سجّل
  await visitor.page.goto(base)
  ok(await seen(visitor.page.getByRole('heading', { name: 'أحدث الطلبات والخدمات' })), 'home feed')
  ok((await visitor.page.getByRole('link', { name: 'التشطيبات والديكور' }).count()) === 1, 'finishing profession')
  await visitor.page.getByRole('heading', { name: 'تصنيفات المهن' }).evaluate((e) => e.scrollIntoView())
  console.log(`SHOT:cats:${(await visitor.page.screenshot({ type: 'jpeg', quality: 55 })).toString('base64')}`)
  for (const name of ['المتاحون الآن', 'أحدث الملفات المهنية', 'كيف تعمل المنصة؟', 'مميزات للعملاء', 'مميزات للصنايعية'])
    ok((await visitor.page.getByRole('heading', { name }).count()) === 0, `removed: ${name}`)
  ok((await visitor.page.getByRole('heading', { name: 'الصنايعية المميزون' }).count()) === 0, 'no featured without ads')
  ok((await visitor.page.getByRole('heading', { name: 'الأعلى تقييمًا' }).count()) === 0, 'no top rated without reviews')
  ok((await visitor.page.getByRole('heading', { name: 'انضم إلى صنايعي' }).count()) === 1, 'visitor sees join')
  await audit(visitor.page, 'home with artisans')
  // الضغط على رابط يُظهر شريط التحميل حتى تصل الصفحة
  await visitor.page.route('**/how-it-works**', async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    await route.continue().catch(() => {})
  })
  await visitor.page.getByRole('contentinfo').getByRole('link', { name: 'كيف تعمل' }).click()
  ok(await seen(visitor.page.getByRole('progressbar')), 'progress on tap')
  await visitor.page.waitForURL('**/how-it-works')
  ok(await visitor.page.getByRole('progressbar').waitFor({ state: 'detached', timeout: 10000 }).then(() => true, () => false), 'progress ends')
  await visitor.page.unroute('**/how-it-works**')
  const own = await page.context().newPage()
  await own.goto(base)
  ok((await own.getByRole('heading', { name: 'انضم إلى صنايعي' }).count()) === 0, 'signed in: no join card')
  await own.close()

  // المناطق والموقع والبحث
  await page.getByLabel('الهرم', { exact: true }).check()
  await page.getByRole('button', { name: 'حفظ المناطق' }).click()
  ok(await seen(page.getByText('تم حفظ المناطق')), 'coverage saved')
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: 30.0131, longitude: 31.2089 })
  await page.getByRole('button', { name: 'حفظ موقعي الحالي' }).click()
  ok(await seen(page.getByText('موقعك محفوظ')), 'location saved')

  const v = visitor.page
  await v.context().grantPermissions(['geolocation'])
  await v.context().setGeolocation({ latitude: 30.05, longitude: 31.21 })
  await v.goto(base + '/search', { waitUntil: 'networkidle' })
  await v.locator('select[name=profession]').selectOption('plumber')
  await v.locator('select[name=subcategory]').selectOption({ label: 'تأسيس سباكة' })
  await v.locator('select[name=governorate]').selectOption('giza')
  await v.locator('select[name=area]').selectOption({ label: 'الهرم' })
  await v.getByRole('button', { name: 'استخدم موقعي' }).click()
  ok(await seen(v.getByText('تم تحديد موقعك')), 'visitor located')
  await v.getByRole('button', { name: 'بحث' }).click()
  await v.waitForURL(/sort=near/)
  ok(await seen(v.getByRole('link', { name: /اسم الاختبار/ })), 'search finds artisan')
  ok(await seen(v.getByText(/على بعد نحو [3-6] كم/)), 'distance shown')
  await audit(v, 'search results')
  await v.goto(base + '/search?profession=painter')
  ok(await seen(v.getByText('لا توجد نتائج مطابقة')), 'search empty')
  const found = await (await fetch(`${base}/api/v1/search?profession=plumber&lat=30.05&lng=31.21`)).json()
  ok(found.total === 1 && found.data[0].distance_km > 0 && !JSON.stringify(found).includes('point'), 'api search')
  ok((await (await fetch(`${base}/api/v1/areas?governorate=giza`)).json()).data.length > 10, 'api areas')

  await visitor.page.goto(base + '/categories/plumber')
  ok(await seen(visitor.page.getByRole('link', { name: /اسم الاختبار/ })), 'listed in profession')
  const api = await (await fetch(`${base}/api/v1/artisans/${publicUrl.split('/').pop()}`)).json()
  ok(api.data?.services.length === 1 && api.data?.portfolio.length === 1 && !JSON.stringify(api).includes('01012345678'), 'api artisan')

  await requests(page)
  await page.goto(base + '/account/artisan', { waitUntil: 'networkidle' })

  await page.getByRole('button', { name: 'حذف الصورة' }).click()
  ok(await seen(page.getByText('معرض أعمالي (0 من 12)')), 'photo deleted')
  ok((await fetch(image, { cache: 'no-store' })).status !== 200, 'file removed from storage')
  await page.getByRole('button', { name: 'حذف الخدمة' }).click()
  ok(await seen(page.getByText('خدماتي (0 من 20)')), 'service deleted')
  await visitor.context.close()
}

// حسابات حقيقية على Supabase المحلي (يُحذف مع نهاية التشغيل)
async function accounts() {
  const { context, page } = await newPage()
  await page.goto(base + '/account')
  ok(page.url().endsWith('/login'), 'guard redirects')

  await fillRegister(page, { role: 'صنايعي فرد', phone: '01012345678' })
  await page.getByLabel('المهنة الأساسية').selectOption('plumber')
  await page.getByLabel('المحافظة').selectOption('giza')
  await page.getByLabel('المنطقة (اختياري)').fill('الهرم')
  await page.getByLabel('البريد الإلكتروني').fill('artisan@example.com')
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click()
  await page.waitForURL('**/account')
  ok(await seen(page.getByText('نوع الحساب: صنايعي')), 'artisan registered')
  ok(await seen(page.getByText('01012345678')), 'phone stored')
  ok((await page.getByLabel('البريد الإلكتروني').inputValue()) === 'artisan@example.com', 'email stored')
  const cookies = await context.cookies()
  ok(cookies.some((c) => c.name.includes('auth-token') && c.httpOnly), 'httpOnly session cookie')
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  ok(violations.length === 0, `a11y account: ${violations.map((v) => v.id)}`)
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'account overflow')

  await professional(page)
  await page.goto(base + '/account', { waitUntil: 'networkidle' })

  const openPanel = (name) => page.locator('summary', { hasText: name }).click()
  await audit(page, 'account menu')
  console.log(`SHOT:account:${(await page.screenshot({ type: 'jpeg', quality: 45, fullPage: true })).toString('base64')}`)
  await openPanel('بياناتي')
  await page.getByLabel('الاسم', { exact: true }).fill('اسم معدل')
  await page.getByRole('button', { name: 'حفظ البيانات' }).click()
  ok(await seen(page.getByText('تم الحفظ')), 'profile saved')
  await page.reload()
  ok((await page.getByLabel('الاسم', { exact: true }).inputValue()) === 'اسم معدل', 'name persisted')

  await openPanel('كلمة المرور')
  await page.getByLabel('كلمة المرور الحالية').fill('wrong-password')
  await page.getByLabel('كلمة المرور الجديدة').fill('new-password-456')
  await page.getByLabel('تأكيد الجديدة').fill('new-password-456')
  await page.getByRole('button', { name: 'تغيير كلمة المرور' }).click()
  ok(await seen(page.getByText('الحالية غير صحيحة')), 'wrong current password')
  await page.getByLabel('كلمة المرور الحالية').fill('password-123')
  await page.getByRole('button', { name: 'تغيير كلمة المرور' }).click()
  ok(await seen(page.getByText('تم تغيير كلمة المرور')), 'password changed')

  await openPanel('الخصوصية وحذف الحساب')
  await page.getByRole('button', { name: 'اطلب حذف حسابي' }).click()
  ok(await seen(page.getByText('سُجّل طلب حذف')), 'deletion request')

  await openPanel('تسجيل الخروج والأجهزة')
  await page.getByRole('button', { name: 'الخروج من كل الأجهزة' }).click()
  await page.waitForURL('**/login')
  await signIn(page, '01012345678', 'password-123')
  ok(await seen(page.getByText('الرقم أو كلمة المرور غير صحيحة')), 'old password refused')
  await signIn(page, '+201012345678', 'new-password-456')
  await page.waitForURL('**/account')
  ok(true, 'login with new password')
  await context.close()

  const customer = await newPage()
  await fillRegister(customer.page, { role: 'عميل أبحث عن صنايعي', phone: '01012345678' })
  await customer.page.getByRole('button', { name: 'إنشاء الحساب' }).click()
  ok(await seen(customer.page.getByText('يوجد حساب بهذا الرقم')), 'duplicate phone')
  ok((await customer.page.getByLabel('الاسم الكامل').inputValue()) === 'اسم الاختبار', 'fields kept after error')
  await customer.page.getByLabel('رقم الموبايل').fill('01112345678')
  await customer.page.getByRole('button', { name: 'إنشاء الحساب' }).click()
  await customer.page.waitForURL('**/account')
  ok(await seen(customer.page.getByText('نوع الحساب: عميل')), 'customer registered')
  ok((await customer.page.getByLabel('المهنة الأساسية').count()) === 0, 'customer has no profession')
  await adminPanel(customer.page)
  await customer.context.close()

  // API لتطبيقات الهاتف
  const post = (path, body) => fetch(`${base}/api/v1/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const res = await post('login', { identifier: '01112345678', password: 'password-123' })
  const { data } = await res.json()
  ok(res.status === 200 && data?.access_token, 'api login')
  const me = await (await fetch(base + '/api/v1/me', { headers: { Authorization: `Bearer ${data?.access_token}` } })).json()
  ok(me.data?.role === 'customer' && me.data?.phone === '01112345678', 'api me')
  ok((await fetch(base + '/api/v1/me')).status === 401, 'api me without token')
  ok((await fetch(base + '/api/v1/me', { headers: { Authorization: 'Bearer junk' } })).status === 401, 'api me bad token')
  ok((await post('refresh', { refresh_token: data?.refresh_token })).status === 200, 'api refresh')
  ok((await post('register', { phone: '123' })).status === 400, 'api validation')
  const statuses = []
  for (let i = 0; i < 12; i++) statuses.push((await post('login', { identifier: '01212345678', password: 'x' })).status)
  ok(statuses[0] === 401 && statuses.at(-1) === 429, `rate limit ${statuses}`)
}

try {
  const links = new Set()
  for (const width of [320, 390, 768, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' })
    const page = await context.newPage()
    page.on('pageerror', (e) => fails.push(`JS: ${e.message}`))
    page.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && fails.push(`console ${page.url()}: ${m.text()}`))
    for (const path of pages) {
      const res = await page.goto(base + path, { waitUntil: 'networkidle' })
      ok(res.status() === 200, `${path}: ${res.status()}`)
      ok((await page.locator('h1').count()) === 1, `${width} ${path}: h1`)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      ok(over <= 0, `${width} ${path}: overflow ${over}px`)
      for (const href of await page.locator('a[href^="/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')))) links.add(href)
      if (width === 390) {
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
        ok(violations.length === 0, `a11y ${path}: ${violations.map((v) => `${v.id}(${v.nodes[0].target})`).join(', ')}`)
      }
    }
    await context.close()
  }
  for (const href of links) ok((await fetch(base + href)).status === 200, `broken link ${href}`)
  for (const id of ['cancellation', 'disputes', 'reviews', 'verification', 'ads', 'data-retention']) {
    const r = await fetch(`${base}/policies/${id}`, { redirect: 'manual' })
    ok(r.status === 308 && r.headers.get('location') === `/privacy#${id}`, `old policy ${id} redirects`)
  }
  const legal = await newPage()
  await legal.page.goto(base + '/privacy', { waitUntil: 'networkidle' })
  ok((await legal.page.locator('main section[id]').count()) === 8, 'all policies on one page')
  console.log(`SHOT:privacy:${(await legal.page.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')}`)
  await legal.page.getByRole('contentinfo').scrollIntoViewIfNeeded()
  console.log(`SHOT:footer:${(await legal.page.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')}`)
  await legal.context.close()
  for (const path of ['/nope', '/categories/nope', '/policies/nope']) ok((await fetch(base + path)).status === 404, `${path} should be 404`)

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  await page.goto(base)
  ok((await page.getAttribute('html', 'dir')) === 'rtl', 'rtl')
  await page.evaluate(() => document.fonts.ready)
  ok((await page.evaluate(() => getComputedStyle(document.body).fontFamily)).includes('Cairo'), 'Cairo font')

  await page.getByLabel('المهنة').selectOption('plumber')
  await page.getByLabel('المحافظة').selectOption('giza')
  await page.getByRole('button', { name: 'بحث' }).click()
  await page.waitForURL(/\/search\?profession=plumber&governorate=giza/)
  ok(await page.getByText('سباك — الجيزة').isVisible(), 'search reflects filters')
  ok((await page.getByLabel('المهنة').inputValue()) === 'plumber', 'search keeps value')

  await page.getByRole('button', { name: 'القائمة' }).click()
  await page.locator('#mobile-menu').getByRole('link', { name: 'من نحن' }).click()
  await page.waitForURL('**/about')
  ok((await page.locator('#mobile-menu').count()) === 0, 'menu closes')

  await page.goto(base + '/design-system')
  await page.getByRole('button', { name: 'افتح النافذة' }).click()
  ok(await page.getByRole('dialog').isVisible(), 'modal opens')
  await page.keyboard.press('Escape')
  ok(!(await page.getByRole('dialog').isVisible()), 'modal closes')

  const headers = (await fetch(base)).headers
  ok(headers.get('content-security-policy')?.includes("frame-ancestors 'none'"), 'csp header')
  ok(headers.get('x-frame-options') === 'DENY' && headers.get('x-content-type-options') === 'nosniff', 'security headers')
  ok((await (await fetch(base + '/api/v1/professions')).json()).data.length === 25, 'api professions')
  ok((await (await fetch(base + '/api/v1/governorates')).json()).data.length === 27, 'api governorates')
  ok((await (await fetch(base + '/sitemap.xml')).text()).includes('/categories/plumber'), 'sitemap')
  ok((await (await fetch(base + '/robots.txt')).text()).includes('Sitemap'), 'robots')
  ok((await (await fetch(base + '/manifest.webmanifest')).json()).icons.length === 3, 'manifest')

  await page.goto(base)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.goto(base + '/about')
  ok(await page.getByRole('heading', { name: 'أنت غير متصل' }).isVisible(), 'offline fallback')
  await context.close()

  await accounts()

  // لقطات مصغرة تُطبع في السجل للمراجعة البصرية
  for (const [name, path, width] of [['home', '/', 390], ['search', '/search?profession=plumber', 390], ['desk', '/', 1280]]) {
    const c = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' })
    const p = await c.newPage()
    await p.goto(base + path, { waitUntil: 'networkidle' })
    console.log(`SHOT:${name}:${(await p.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')}`)
    await c.close()
  }
} catch (e) {
  fails.push(e.message)
} finally {
  await browser.close()
  process.kill(-server.pid)
}

console.log(`checks: ${checks}, failures: ${fails.length}`)
for (const f of new Set(fails)) console.log('FAIL', f)
process.exit(fails.length ? 1 : 0)
