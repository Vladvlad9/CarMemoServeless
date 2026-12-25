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
    if (url.pathname === '/missing-avatar.png') return route.abort()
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
    window.records = []
    window.expenses = [
      {
        vehicleId: 1,
        id: 1,
        categoryId: 2,
        amount: 2500,
        currency: 'BYN',
        expenseDate: '2025-01-03',
        mileage: null,
      },
      {
        vehicleId: 1,
        id: 2,
        categoryId: 1,
        amount: 4400,
        currency: 'USD',
        expenseDate: '2025-02-02',
        mileage: null,
      },
    ]
    const lists = []
    window.Telegram = {
      WebApp: {
        ready() {},
        requestWriteAccess(cb) {
          cb(!!window.allowNotifications)
        },
        initData: 'test',
        Serverless: {
          call(name, x, cb) {
            if (name === 'parts' && x.action === 'purchased')
              return cb(null, {
                parts: [
                  {
                    id: x.vehicleId + 10,
                    listId: 1,
                    listName: 'ТО',
                    name: x.vehicleId === 1 ? 'Масло' : 'Фильтр',
                    quantityMilli: 1000,
                    unit: 'шт.',
                    price: 2500,
                    currency: 'BYN',
                  },
                ],
              })
            if (name === 'parts') {
              const list = lists.find((l) => l.id === x.listId)
              if (x.action === 'lists')
                return cb(null, structuredClone({ lists }))
              if (x.action === 'create')
                lists.push({ ...x, id: lists.length + 1, parts: [] })
              if (x.action === 'updateList') list.currency = x.currency
              if (x.action === 'add') list.parts.push({ ...x, id: 1 })
              if (x.action === 'edit') Object.assign(list.parts[0], x)
              return cb(null, { id: lists.length })
            }
            if (name === 'getExpenseCategories')
              return cb(null, {
                categories: [
                  { id: 1, name: 'Топливо' },
                  { id: 2, name: 'Мойка и уход' },
                ],
              })
            if (name === 'deleteExpense') {
              const expense = window.expenses.find(
                (r) => r.id === x.id && r.vehicleId === x.vehicleId,
              )
              expense.deleted = true
              return cb(null, { id: x.id })
            }
            if (name === 'createExpense') {
              const expense = { ...x, id: window.expenses.length + 1 }
              window.expenses.unshift(expense)
              return cb(null, { expense })
            }
            if (name === 'getExpenses' || name === 'getExpenseSummary') {
              const rows = window.expenses.filter(
                (r) =>
                  !r.deleted &&
                  r.vehicleId === x.vehicleId &&
                  (!x.currency || r.currency === x.currency) &&
                  (!x.categoryId || r.categoryId === x.categoryId) &&
                  (!x.from || r.expenseDate >= x.from) &&
                  (!x.to || r.expenseDate <= x.to),
              )
              if (name === 'getExpenses')
                return cb(null, {
                  expenses: x.before ? rows.slice(2) : rows.slice(0, 2),
                  next: !x.before && rows.length > 2 ? rows[1] : null,
                })
              const totals = []
              for (const r of rows) {
                let t = totals.find((t) => t.currency === r.currency)
                if (!t) {
                  t = { currency: r.currency, total: 0, count: 0 }
                  totals.push(t)
                }
                t.total += r.amount
                t.count++
              }
              const stats = rows.map((r) => ({
                ...r,
                total: r.amount,
                count: 1,
                month: r.expenseDate.slice(0, 7),
              }))
              return cb(null, { totals, byCategory: stats, byMonth: stats })
            }
            window.calls.push(x.action || name)
            const car = {
              id: 1,
              brand: 'BMW',
              model: '320d',
              year: 2018,
              mileage: 184520,
            }
            const admin = location.search !== '?empty'
            const prefs = JSON.parse(
              localStorage.getItem('prefs') || 'null',
            ) || {
              accent: 'platinum',
              currency: 'BYN',
              days: 7,
              km: 500,
              enabled: true,
              telegram: false,
            }
            if (name === 'preferences') {
              if (x.action === 'reminders')
                return cb(null, {
                  items: [{ vehicleId: 1, text: 'Пора обновить пробег' }],
                })
              localStorage.setItem('prefs', JSON.stringify(x))
              return cb(null, { settings: x })
            }
            if (name === 'expenseTrash') {
              if (x.action === 'restore') {
                window.expenses.find((r) => r.id === x.id).deleted = false
                return cb(null, { id: x.id })
              }
              return cb(null, {
                items: window.expenses
                  .filter((r) => r.deleted)
                  .map((r) => ({
                    ...r,
                    date: r.expenseDate,
                    category: 'Топливо',
                    brand: 'BMW',
                    model: '320d',
                  })),
                next: null,
              })
            }
            if (name === 'ensureUser')
              return cb(null, {
                settings: prefs,
                firstName: 'Влад',
                lastName: admin ? 'Иванов' : null,
                username: admin ? 'test_driver' : null,
                createdAt: '2026-12-22T12:00:00Z',
                photoUrl: !admin
                  ? null
                  : location.search === '?broken'
                    ? '/missing-avatar.png'
                    : '/car.png',
                isAdmin: admin,
              })
            if (name === 'getServiceIntervals') {
              const intervals =
                x.vehicleId === 1
                  ? [
                      {
                        id: 1,
                        title: 'Колодки',
                        category: 'brakes',
                        mileage: 170000,
                        intervalKm: 40000,
                      },
                      {
                        id: 2,
                        title: 'Масло',
                        category: 'fluids',
                        mileage: 175000,
                        intervalKm: 10000,
                      },
                      {
                        id: 3,
                        title: 'Воздушный фильтр',
                        category: 'filters',
                        mileage: 172000,
                        intervalKm: 15000,
                      },
                      {
                        id: 4,
                        title: 'Ремень ГРМ',
                        category: 'engine',
                        mileage: 184600,
                        intervalKm: 80000,
                      },
                    ]
                  : window.records.filter((r) => r.vehicleId === x.vehicleId)
              return cb(null, { intervals })
            }
            if (name === 'getServiceCategories')
              return cb(null, {
                categories: [{ id: 1, name: 'Масла и технические жидкости' }],
              })
            if (name === 'createServiceRecord') {
              const record = {
                ...x,
                id: 1,
                purchasedParts: x.purchasedPartIds.map((id) => ({
                  id,
                  name: 'Фильтр',
                  quantityMilli: 1000,
                  unit: 'шт.',
                  listName: 'ТО',
                })),
              }
              window.records.push(record)
              return cb(null, { record })
            }
            if (name === 'getServiceRecords')
              return cb(null, {
                records: window.records.filter(
                  (r) => r.vehicleId === x.vehicleId,
                ),
                next: null,
              })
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
            if (name === 'garage') {
              window.inventory ??= {
                cars: admin
                  ? [car, { ...car, id: 2, brand: 'Audi', model: 'A4' }]
                  : [],
                archived: [],
              }
              const { cars, archived } = window.inventory
              if (x.action === 'edit') {
                const item = cars.find((c) => c.id === x.id)
                Object.assign(item, x)
                return cb(null, { car: structuredClone(item) })
              }
              if (['primary', 'restore', 'archive'].includes(x.action)) {
                const source = x.action === 'restore' ? archived : cars
                const [item] = source.splice(
                  source.findIndex((c) => c.id === x.id),
                  1,
                )
                if (x.action === 'archive') archived.push(item)
                else if (x.action === 'primary') cars.unshift(item)
                else cars.push(item)
                return cb(null, structuredClone(window.inventory))
              }
              if (x.action === 'list')
                return cb(null, structuredClone(window.inventory))
            }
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
  await visible('.card.soon .ring b')
  assert.equal(await page.textContent('.card:first-child .ring b'), '480')
  assert.equal(await page.locator('.card').count(), 3)
  await capture('garage')
  await click('button:has-text("Списки запчастей")')
  for (const name of ['Зима', 'ТО']) {
    await click('button:has-text("Новый список")')
    await page.locator('.parts dialog input').first().fill(name)
    assert.equal(await page.inputValue('.parts dialog select'), 'BYN')
    assert.deepEqual(
      await page.locator('.parts dialog option:enabled').allTextContents(),
      ['BYN', 'EUR', 'USD'],
    )
    await page.selectOption('.parts dialog select', 'USD')
    await click('.parts dialog .primary')
    await visible('.parts h1:text-is("' + name + '")')
    if (name === 'Зима') await click('button:has-text("К спискам")')
  }
  await click('button:has-text("Добавить запчасть")')
  const fields = page.locator('.parts dialog input')
  await fields.nth(0).fill('Масло')
  await fields.nth(1).fill('4,5')
  await fields.nth(2).fill('10')
  await page.locator('.parts dialog select').first().selectOption('л')
  await click('.parts dialog .primary')
  await visible('article .row:last-child b:has-text("45,00")')
  await click('button:has-text("Название и валюта")')
  assert.equal(await page.inputValue('.parts dialog select'), 'USD')
  await page.selectOption('.parts dialog select', 'BYN')
  await click('.parts dialog .primary')
  await visible('article .row:last-child b:text-is("45,00 BYN")')
  await capture('parts')
  await click('[aria-label="Отметить покупку"]')
  await visible('article .row:last-child b:text-is("0,00 BYN")')
  await click('button:has-text("К спискам")')
  assert.equal(await page.locator('.parts .entry').count(), 2)
  await tab('garage')
  await click('#vehicle button.wide')
  await visible('.card:has-text("Обновите пробег")')
  await click('#tabs .add')
  await visible('[data-action=service]')
  await page.waitForTimeout(300)
  await capture('menu')
  await click('[data-action=service]')
  await page.selectOption('[name=categoryId]', '1')
  await page.fill('[name=title]', 'Замена масла')
  await page.waitForTimeout(300)
  await capture('service')
  await click('summary:text("Купленные запчасти")')
  await click('.purchase input')
  await capture('service-parts')
  await page.selectOption('[name=vehicleId]', '2')
  await visible('.purchase:has-text("Фильтр")')
  assert.equal(await page.isChecked('.purchase input'), false)
  await click('.purchase input')
  await page.fill('[name=mileage]', '181500')
  await click('summary:text("Стоимость")')
  await page.fill('[name=partsCost]', '65,05')
  await page.fill('[name=laborCost]', '0')
  await click('summary:text("Следующая замена")')
  await page.fill('[name=intervalKm]', '10000')
  await page.fill('[name=intervalMonths]', '12')
  await page.fill('[name=notes]', '5W-30')
  await click('#serviceForm [type=submit]')
  await visible('#services h2')
  const [record] = await page.evaluate(() => window.records)
  assert.deepEqual(record.purchasedPartIds, [12])
  await visible('#services div:has-text("Фильтр")')
  assert.equal(record.vehicleId, 2)
  assert.equal(record.partsCost, 6505)
  assert.equal(record.laborCost, 0)
  assert.equal(record.intervalKm, 10000)
  assert.equal(record.intervalMonths, 12)
  await capture('services')
  await page.selectOption('#historyCar', '1')
  await visible('p:text("Записей об обслуживании пока нет.")')
  await click('.switcher button:first-child')
  await tab('garage')
  await click('#tabs .add')
  await click('[data-action=update]')
  await page.fill('input[name=mileage]', '185000')
  await click('[type=submit]')
  assert.match(await page.textContent('#km'), /185\s?000/)
  await visible('.card:has-text("Пора менять")')
  await click('#update')
  await page.fill('input[name=mileage]', '185150')
  await click('[type=submit]')
  await visible('.card:has-text("Перепробег")')
  assert.equal(await page.textContent('.card:first-child .ring b'), '150')
  await tab('history')
  await visible('#older')
  await capture('history')
  await click('#older')
  await visible('#readings li:nth-child(2)')
  await page.selectOption('#historyCar', '2')
  await visible('#readings b:text("200 км")')
  await tab('garage')
  await visible('#choose:has-text("Audi")')
  await visible('.card:has-text("Замена масла")')
  assert.match(await page.textContent('.ring b'), /6\s?980/)
  await capture('single')
  await click('#choose')
  await click('#cars button:first-child')
  await tab('expenses')
  await visible('#expenses strong:has-text("25,00 BYN")')
  await click('#expenses .primary')
  await page.selectOption('#expenseForm [name=categoryId]', '1')
  await page.fill('#expenseForm [name=amount]', '125,501')
  await click('#expenseForm .primary')
  await visible('#expenseForm [role=alert]')
  await page.fill('#expenseForm [name=amount]', '125,50')
  await page.fill('#expenseForm [name=notes]', 'Полный бак')
  for (const width of [320, 360, 393, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const date = await page
      .locator('#expenseForm [name=expenseDate]')
      .boundingBox()
    const mileage = await page
      .locator('#expenseForm [name=mileage]')
      .boundingBox()
    assert.equal(date.height, mileage.height)
    assert.ok(date.x + date.width <= width)
    if (width < 360) assert.ok(date.y + date.height <= mileage.y)
    else {
      assert.equal(date.y, mileage.y)
      assert.ok(date.x + date.width + 9 <= mileage.x)
    }
  }
  await capture('expense-form')
  await click('#expenseForm .primary')
  await visible('#expenses strong:has-text("150,50 BYN")')
  await visible('#expenses strong:has-text("44,00 USD")')
  await visible('.confirmation:has-text("Расход сохранён")')
  assert.equal(await page.evaluate(() => window.expenses[0].amount), 12550)
  await page.locator('.confirmation').waitFor({ state: 'hidden' })
  await capture('expenses')
  await click('#expenses button:has-text("Показать ещё")')
  await visible('#expenses .entry:nth-last-child(3)')
  await page.selectOption('#expenses [aria-label="Валюта"]', 'BYN')
  await visible('#expenses details')
  await click('#expenses summary')
  await visible('#expenses .month:first-of-type')
  assert.equal(await page.locator('#expenses strong').count(), 1)
  await click('#expenses button:text-is("Месяц")')
  await visible('#expenses strong:has-text("125,50 BYN")')
  await click('#expenses .entry:has-text("Полный бак")')
  await click('dialog button:text-is("Удалить расход")')
  await capture('confirm-delete')
  await click('dialog button:text-is("Отмена")')
  assert.equal(await page.evaluate(() => window.expenses[0].deleted), undefined)
  await click('dialog button:text-is("Удалить расход")')
  await click('dialog button:text-is("Удалить")')
  await visible('#expenses p:has-text("Нет расходов")')
  assert.equal(await page.locator('#expenses strong').count(), 0)
  await click('#expenses button:text-is("Всё время")')
  await visible('#expenses strong:has-text("25,00 BYN")')
  await page.selectOption('#expenses [aria-label="Автомобиль"]', '2')
  await visible('#expenses p:has-text("Нет расходов")')
  await click('#tabs .add')
  await click('[data-action=expense]')
  await visible('#expenseForm')
  await click('dialog[open] [aria-label="Закрыть"]')
  await click('#settings')
  await visible('.profile-card img')
  await page.locator('.profile-card img').evaluate((img) => img.decode())
  await visible('.profile-card h2:text-is("Влад Иванов")')
  await visible('.profile-card span:text-is("@test_driver")')
  await visible('.profile-card small:has-text("22 декабря 2026")')
  await capture('profile-garage')
  const manageCar = () => click('#myGarage .row:has-text("Audi")')
  await manageCar()
  await capture('manage-car')
  await click('button:text-is("Изменить данные")')
  await page.fill('input[name=model]', 'A6')
  await click('dialog[open] [type=submit]')
  await visible('#myGarage .row:has-text("A6")')
  await manageCar()
  await click('button:text-is("Сделать основным")')
  await visible('#myGarage .row:first-child:has-text("Audi")')
  await manageCar()
  await click('button:text-is("Перенести в архив")')
  await click('button:text-is("Отмена")')
  await click('button:text-is("Перенести в архив")')
  await click('button:text-is("Подтвердить перенос")')
  await click('#myGarage .switch')
  await manageCar()
  await click('button:text-is("Восстановить автомобиль")')
  await visible('#myGarage .row:first-child:has-text("BMW")')
  await visible('#myGarage .row:has-text("A6")')
  await click('summary')
  await click('#next')
  await visible('#page:text("2 из 2")')
  await click('#refresh')
  await visible('#page:text("1 из 2")')
  await click('#preferences button:has-text("Корзина расходов")')
  await click('#preferences button:text-is("Восстановить")')
  await visible('#preferences [role=status]')
  assert.equal(await page.evaluate(() => window.expenses[0].deleted), false)
  const closePref = () => click('#preferences [aria-label="Закрыть"]')
  await closePref()
  await click('#preferences button:has-text("Оформление")')
  await click('#preferences button:text-is("Синий")')
  await page.selectOption('#preferences select', 'USD')
  await click('#preferences .primary')
  await visible('#preferences span:text-is("USD")')
  await click('#preferences button:has-text("Пробег и ТО")')
  await capture('notifications')
  await click('#preferences input[type=checkbox]:last-of-type >> nth=1')
  await click('#preferences .primary')
  await visible('#preferences [role=alert]')
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.prefs).telegram),
    false,
  )
  await page.evaluate(() => (window.allowNotifications = true))
  await click('#preferences .primary')
  await visible('#preferences button:has-text("В Telegram"):has-text("Вкл.")')
  if (process.env.SHOTS)
    await page
      .locator('#preferences')
      .screenshot({ path: join(process.env.SHOTS, 'sections.png') })
  await click('#preferences button:has-text("Экспорт данных")')
  await click('#preferences button:text-is("Подготовить файл")')
  await visible('#preferences a[download]')
  await closePref()
  await page.goto('https://test.local/?broken')
  await tab('profile')
  await visible('.avatar:text-is("ВИ")')
  await visible('#preferences span:text-is("USD")')
  await click('#tabs .add')
  await click('[data-action=expense]')
  assert.equal(await page.inputValue('#expenseForm [name=currency]'), 'USD')
  await click('dialog[open] [aria-label="Закрыть"]')

  await page.goto('https://test.local/?empty')
  await visible('#empty')
  await capture('empty')
  await tab('expenses')
  await visible('#expenses button:has-text("Добавить автомобиль")')
  await tab('garage')
  await tab('profile')
  await visible('.avatar:text-is("В")')
  assert.equal(await page.locator('.profile-card img').count(), 0)
  await capture('profile')
  assert.equal(await page.locator('details').isVisible(), false)
  await click('#tabs .add')
  assert.ok(await page.isDisabled('[data-action=service]'))
  assert.ok(await page.isDisabled('[data-action=update]'))
  await click('[data-action=add]')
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
