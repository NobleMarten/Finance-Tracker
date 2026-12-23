import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'
import { analytics } from './design-data'

const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true })
const total = page => page.getByRole('tabpanel').locator('[aria-live]')
const exact = /12\s?530\s?₽/

test.beforeEach(async ({ page }) => {
  await mockApi(page)
})

test('full total precedes slow history and survives tab changes', async ({ page }) => {
  let finished = false
  let summaries = 0
  let reports = 0
  await page.route(/\/api\/expenses\?/, async route => {
    await new Promise(resolve => setTimeout(resolve, 2000))
    finished = true
    await route.fulfill({ json: { items: [], next_cursor: null } })
  })
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path === '/api/stats') summaries++
    if (path === '/api/analytics') reports++
  })
  await page.goto('/')
  await expect(total(page)).toHaveText(exact)
  expect(finished).toBe(false)
  for (let i = 0; i < 2; i++) {
    await nav(page, 'Статистика').click()
    await expect(page.getByText(exact).first()).toBeVisible()
    await nav(page, 'Главная').click()
    expect(await total(page).textContent()).toMatch(exact)
  }
  expect([summaries, reports]).toEqual([1, 1])
  await expect(page.getByText('Пока нет трат')).toBeVisible()
  await expect(total(page)).toHaveText(exact)
})

test('mobile keypad and calendar keep focus out of amount', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await page.goto('/')
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).tap()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  const amount = form.getByLabel('Сумма в рублях')
  await expect(form).toBeVisible()
  await expect(amount).not.toBeFocused()
  await form.getByRole('button', { name: '3', exact: true }).tap()
  await expect(amount).toHaveValue('3')
  const description = form.getByRole('textbox', { name: 'Описание', exact: true })
  const positions = () => form.evaluate(el => [
    el, ...el.querySelectorAll('input'),
  ].map(node => node.getBoundingClientRect().top))
  const before = await positions()
  await description.tap()
  await expect(form.getByRole('button', { name: '3', exact: true })).toBeHidden()
  // Simulate only visualViewport resize, not native iOS keyboard behavior.
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: innerHeight - 315 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
  expect(await positions()).toEqual(before)
  await page.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await expect(form.getByRole('button', { name: '3', exact: true })).toBeVisible()
  expect(await positions()).toEqual(before)
  await description.tap()
  await form.getByRole('button', { name: 'Готово' }).tap()
  await expect(description).not.toBeFocused()
  const date = form.getByRole('button', { name: /^Дата расхода/ })
  await date.tap()
  await page.getByRole('button', { name: '15', exact: true }).tap()
  await expect(date).toBeFocused()
  await form.getByRole('button', { name: 'Добавить расход', exact: true }).tap()
  await expect(form).toBeHidden()
  await nav(page, 'История').tap()
  await expect(nav(page, 'История')).toHaveAttribute('aria-current', 'page')
})

test('failed summary can be retried and zero is a valid result', async ({ page }) => {
  let failed = false
  await page.route(/\/api\/stats\?/, route => {
    if (failed) return route.fulfill({ json: { currentmonth: 0, daily: [] } })
    failed = true
    return route.fulfill({ status: 503, json: { error: 'Ошибка' } })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Повторить', exact: true }).click()
  await expect(total(page)).toHaveText(/^0\s?₽$/)
})

test('late analytics for another month cannot replace the selection', async ({ page }) => {
  await page.route(/\/api\/analytics\?/, async route => {
    if (new URL(route.request().url()).searchParams.get('month') === '11') return route.fallback()
    await new Promise(resolve => setTimeout(resolve, 500))
    await route.fulfill({ json: { ...analytics, currentmonth: 777 } })
  })
  await page.goto('/')
  await nav(page, 'Статистика').click()
  await expect(page.getByText(exact).first()).toBeVisible()
  await page.getByLabel('Предыдущий месяц').click()
  await expect(page.getByText(exact)).toHaveCount(0)
  await page.getByLabel('Следующий месяц').click()
  await expect(page.getByText(exact).first()).toBeVisible()
  await page.getByLabel('Предыдущий месяц').click()
  await expect(page.getByText(/^777\s?₽$/).first()).toBeVisible()
})

test('20 single taps switch tabs during loading, modal blocks background', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await page.route(/\/api\/analytics\?/, async route => {
    await new Promise(resolve => setTimeout(resolve, 2000))
    await route.fallback()
  })
  await page.goto('/')
  const labels = ['История', 'Статистика', 'Главная']
  const points = {}
  for (const label of labels) {
    const box = await nav(page, label).boundingBox()
    points[label] = [box.x + box.width / 2, box.y + box.height / 2]
  }
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).tap()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('nav'), points.История)).toBe(false)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.evaluate(() => {
    window.transitions = []
    const nav = document.querySelector('nav')
    new MutationObserver(records => {
      for (const record of records) {
        if (record.target.hasAttribute('aria-current')) window.transitions.push(record.target.ariaLabel)
      }
    }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] })
  })
  const expected = []
  for (let i = 0; i < 20; i++) {
    const label = labels[i % labels.length]
    await page.evaluate(() => document.querySelector('.overflow-y-auto')?.scrollBy(0, 100))
    await page.touchscreen.tap(...points[label])
    expected.push(label)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())))
    expect(await page.evaluate(() => window.transitions)).toEqual(expected)
  }
})

test('expired session discards cached reports before signing in again', async ({ page }) => {
  await page.goto('/')
  await expect(total(page)).toHaveText(exact)
  await nav(page, 'Статистика').click()
  await expect(page.getByText(exact).first()).toBeVisible()
  await page.route('**/api/login', route => route.fulfill({ status: 204 }))
  await page.route(/\/api\/stats\?/, route => route.fulfill({ json: { currentmonth: 42, daily: [] } }))
  await page.route(/\/api\/analytics\?/, route => route.fulfill({ json: { ...analytics, currentmonth: 42 } }))
  await page.evaluate(() => window.dispatchEvent(new Event('auth:unauthorized')))
  await page.locator('input[type=email]').fill('second@example.com')
  await page.locator('input[type=password]').fill('example-password')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(total(page)).toHaveText(/^42\s?₽$/)
  await nav(page, 'Статистика').click()
  await expect(page.getByText(/^42\s?₽$/).first()).toBeVisible()
})

test('week spanning two years waits for December independently of January and FX', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-01T10:00:00+03:00'))
  let release
  const pending = new Promise(resolve => { release = resolve })
  await page.route(/\/api\/rate\?/, async route => {
    await pending
    await route.fallback()
  })
  await page.route(/\/api\/stats\?/, async route => {
    const year = new URL(route.request().url()).searchParams.get('year')
    if (year === '2026') await pending
    const row = year === '2026' ? { date: '2026-12-31', amount: 8 } : { date: '2027-01-01', amount: 5 }
    await route.fulfill({ json: { currentmonth: row.amount, daily: [row] } })
  })
  await page.goto('/')
  await expect(total(page)).toHaveText(/^5\s?₽$/)
  await page.getByRole('button', { name: /Период: Месяц/ }).click()
  await page.getByRole('option', { name: 'Неделя' }).click()
  await expect(total(page)).toHaveText(/—/)
  release()
  await expect(total(page)).toHaveText(/^13\s?₽$/)
})

test('editing across days and deleting invalidate both reports', async ({ page }) => {
  let sum = 320
  const row = { id: 1, title: 'Кофе', amount: 320, spent_at: '2026-11-16T09:12:00+03:00' }
  await page.route(/\/api\/expenses\?/, route => route.fulfill({ json: { items: sum ? [row] : [] } }))
  await page.route('**/api/expenses/1', route => {
    if (route.request().method() === 'DELETE') {
      sum = 0
      return route.fulfill({ status: 204 })
    }
    Object.assign(row, route.request().postDataJSON())
    sum = row.amount
    return route.fulfill({ json: row })
  })
  await page.route(/\/api\/(stats|analytics)\?/, route => route.fulfill({ json: {
    ...analytics, currentmonth: sum, daily: [], topexp: [], insights: { ...analytics.insights, count: sum ? 1 : 0 },
  } }))
  await page.goto('/')
  await nav(page, 'Статистика').click()
  await expect(page.getByText(/^320\s?₽$/).first()).toBeVisible()
  await nav(page, 'Главная').click()
  const coffee = page.getByRole('button', { name: /^Кофе/ }).first()
  await coffee.click()
  const form = page.getByRole('dialog', { name: 'Изменить расход' })
  await form.getByLabel('Сумма в рублях').fill('321')
  await form.getByRole('button', { name: /^Дата расхода/ }).click()
  await page.getByRole('button', { name: '15', exact: true }).click()
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toBeHidden()
  expect(row.spent_at).toContain('2026-11-15')
  await expect(total(page)).toHaveText(/^321\s?₽$/)
  await nav(page, 'Статистика').click()
  await expect(page.getByText(/^321\s?₽$/).first()).toBeVisible()
  await nav(page, 'Главная').click()
  await coffee.click()
  await form.getByLabel('Удалить расход').click()
  await form.getByLabel('Подтвердить удаление').click()
  await expect(form).toBeHidden()
  await expect(total(page)).toHaveText(/^0\s?₽$/)
  await nav(page, 'Статистика').click()
  await expect(page.getByText('Пока нет трат').first()).toBeVisible()
})

test('day rollover reloads the summary on resume', async ({ page }) => {
  let day = 16
  await page.route(/\/api\/stats\?/, route => route.fulfill({ json: { currentmonth: day, daily: [] } }))
  await page.goto('/')
  await expect(total(page)).toHaveText(/^16\s?₽$/)
  day = 17
  await page.clock.setFixedTime(new Date('2026-11-17T01:00:00+03:00'))
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await expect(total(page)).toHaveText(/^17\s?₽$/)
})

test('keyboard overlays the expense sheet during viewport pan and resize', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await page.goto('/')
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).tap()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  const description = form.getByRole('textbox', { name: 'Описание', exact: true })
  await description.waitFor()
  await form.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)))
  const positions = () => form.evaluate(el => [el, ...el.querySelectorAll('input')].map(node =>
    Math.round(node.getBoundingClientRect().top - visualViewport.offsetTop)))
  const before = await positions()
  await description.tap()
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 80 })
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: innerHeight - 315 })
    visualViewport.dispatchEvent(new Event('resize'))
    visualViewport.dispatchEvent(new Event('scroll'))
  })
  expect(await positions()).toEqual(before)
  await page.setViewportSize({ width: 390, height: 529 })
  await page.evaluate(() => {
    delete visualViewport.offsetTop
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await expect.poll(positions).toEqual(before)
  await expect(description).toBeFocused()
  await description.press('Enter')
  expect(await positions()).toEqual(before)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(positions).toEqual(before)
  await expect(form.getByRole('button', { name: '3', exact: true })).toBeVisible()
})
