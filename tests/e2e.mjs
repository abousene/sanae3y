// اختبار متصفح على ناتج البناء الحقيقي (next start).
import AxeBuilder from '@axe-core/playwright'
import { spawn } from 'node:child_process'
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

const pages = ['/', '/search', '/categories', '/categories/plumber', '/how-it-works', '/about', '/contact', '/faq', '/terms', '/privacy', '/policies/cancellation', '/policies/data-retention', '/login', '/register', '/design-system', '/offline']
const browser = await chromium.launch()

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
  ok(headers.get('x-frame-options') === 'DENY' && headers.get('x-content-type-options') === 'nosniff', 'security headers')
  ok((await (await fetch(base + '/api/v1/professions')).json()).data.length === 24, 'api professions')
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
