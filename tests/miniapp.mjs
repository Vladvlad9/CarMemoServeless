import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { join } from 'node:path'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const root = process.env.UI_ROOT || 'miniapp/dist'
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === 'telegram.org')
      return route.fulfill({ body: '', contentType: 'application/javascript' })
    if (url.hostname !== 'test.local') return route.abort()
    return route.fulfill({
      path: join(root, url.pathname === '/' ? 'index.html' : url.pathname),
    })
  })
  await page.addInitScript(() => {
    let failed = false
    window.calls = []
    window.Telegram = {
      WebApp: {
        ready() {},
        initData: 'test',
        Serverless: {
          call(name, x, cb) {
            window.calls.push(x.action || name)
            const car = {
              id: 1,
              brand: 'BMW',
              model: '320d',
              year: 2018,
              mileage: 184520,
            }
            const admin = location.search !== '?empty'
            if (name === 'ensureUser')
              return cb(null, { firstName: 'Влад', isAdmin: admin })
            if (name === 'adminUsers')
              return cb(null, {
                total: 21,
                pages: 2,
                rows: [
                  {
                    telegramId: x.page,
                    firstName: 'Влад',
                    createdAt: '2026-01-01',
                  },
                ],
              })
            if (x.action === 'list')
              return cb(null, {
                cars: admin ? [car, { ...car, id: 2, brand: 'Audi' }] : [],
              })
            if (x.action === 'history')
              return cb(null, {
                entries: [
                  {
                    id: x.before ? 2 : 1,
                    time: 1700000000,
                    source: 'manual',
                    mileage: 100 * x.id,
                    delta: x.before ? null : 50,
                  },
                ],
                next: x.before ? null : { time: 1, id: 2 },
              })
            if (x.action === 'get')
              return cb(null, { data: null, credit: null })
            if (x.action === 'put' && !failed) {
              failed = true
              return cb({ type: 'ENDPOINT_ERROR', message: 'test' })
            }
            if (name === 'vehiclePhoto') return cb(null, { ok: true })
            cb(null, { car: { ...car, ...x, id: x.id || 3 } })
          },
        },
      },
    }
  })
  const click = (s) => page.locator(s).click()
  const tab = (name) => click('[data-tab=' + name + ']')
  const visible = (s) => page.locator(s).waitFor()
  const capture = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: join(process.env.SHOTS, name + '.png') })
  }
  await page.goto('https://test.local/')
  await visible('#photoEdit:not(:disabled)')
  await capture('garage')
  await click('#update')
  await page.fill('input[name=mileage]', '185000')
  await click('[type=submit]')
  assert.match(await page.textContent('#km'), /185\s?000/)
  await tab('history')
  await visible('#older')
  await capture('history')
  await click('#older')
  await visible('#readings li:nth-child(2)')
  await page.selectOption('#historyCar', '2')
  await visible('#readings b:text("200 км")')
  await tab('garage')
  await visible('#choose:has-text("Audi")')
  await click('#choose')
  await click('#cars button:first-child')
  await tab('expenses')
  await visible('#expenses')
  await click('#settings')
  await click('summary')
  await click('#next')
  await visible('#page:text("2 из 2")')
  await click('#refresh')
  await visible('#page:text("1 из 2")')
  await page.goto('https://test.local/?empty')
  await visible('#empty')
  await capture('empty')
  await tab('profile')
  assert.equal(await page.locator('details').isVisible(), false)
  await click('#tabs .add')
  await capture('form')
  for (const [name, value] of Object.entries({
    brand: 'Audi',
    model: 'A4',
    year: '2020',
    mileage: '0',
  }))
    await page.fill('input[name=' + name + ']', value)
  await page.setInputFiles('#upload', 'miniapp/public/car.png')
  await visible('#preview')
  await click('[type=submit]')
  await visible('form [role=alert]:text("Повторите")')
  await click('[type=submit]')
  await visible('#hero.custom')
  await click('#photoEdit')
  await click('#clearPhoto')
  await click('[type=submit]')
  await visible('#hero:not(.custom)')
  const calls = await page.evaluate(() => window.calls)
  assert.equal(calls.filter((n) => n === 'add').length, 1)
  assert.equal(calls.filter((n) => n === 'put').length, 2)
  assert.ok(calls.includes('remove'))
  assert.deepEqual(errors, [])
  console.log('Mini App browser checks passed')
} finally {
  await browser.close()
}
