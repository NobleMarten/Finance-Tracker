import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const currency = page => page.getByRole('button', { name: /изменить валюту/ })
const total = page => page.getByRole('tabpanel').locator('[aria-live]')
const week = page => page.getByRole('group', { name: /Расходы по дням недели/ })

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
})

test('currency and privacy follow the selected period without refetching', async ({ page }) => {
  const calls = []
  page.on('request', req => {
    if (new URL(req.url()).pathname.startsWith('/api/')) calls.push(req.url())
  })
  await page.goto('/')
  await expect(total(page)).toHaveText(/12\s?530\s?₽/)
  const recent = page.locator('.qg-tx-row').first()
  await expect(recent).toHaveAccessibleName(/₽/)
  await expect(button(page, 'Добавить расход')).toBeEnabled()
  const before = calls.slice()
  await currency(page).click()
  await page.keyboard.press('Escape')
  await expect(currency(page)).toBeFocused()
  await currency(page).click()
  await page.getByRole('button', { name: /Доллар США/ }).click()
  await expect(total(page)).toHaveText(/155,37\s?\$/)
  await expect(recent).toHaveAccessibleName(/\$/)
  await button(page, 'Период: Месяц. Изменить').press('End')
  await expect(total(page)).toHaveText(/12,40\s?\$/)
  await button(page, 'Скрыть финансовые суммы').click()
  await expect(recent).not.toHaveAccessibleName(/[₽$]/)
  expect(calls).toEqual(before)
  await button(page, 'Статистика').click()
  await expect(button(page, 'Показать: крупные траты')).toBeVisible()
  await expect(page.getByRole('group', { name: /Траты по дням/ })).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(/\d\s*[₽$%]/)
})

test('USD cents keep the animated total colour when counting stops', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(total(page)).toHaveText(/12\s?530\s?₽/)
  await currency(page).click()
  await page.getByRole('button', { name: /Доллар США/ }).click()
  const counter = total(page).locator('[data-count]')
  await expect(counter).toHaveAttribute('data-count', /,\d{2}/)
  const colour = await counter.evaluate(el => getComputedStyle(el, '::before').color)
  await expect(counter).toHaveCount(0)
  await expect(total(page)).toHaveText(/155,37\s?\$/)
  await expect(total(page).getByText(',37', { exact: true })).toHaveCSS('color', colour)
  await expect(total(page)).toHaveCSS('color', colour)
})

test('unavailable USD keeps RUB and explains the fallback until recovery', async ({ page }) => {
  let rate = 0
  await page.route(/\/api\/rate\?/, route => route.fulfill({ json: { rate } }))
  await page.goto('/')
  await currency(page).click()
  const usd = page.getByRole('button', { name: /Доллар США/ })
  await expect(usd).toContainText('курс недоступен')
  await usd.click()
  await expect(page.getByRole('alert')).toContainText('Суммы остаются в RUB')
  await expect(total(page)).toHaveText(/12\s?530\s?₽/)
  rate = 0.01
  await button(page, 'Обновить курс').click()
  await expect(usd).not.toContainText('курс недоступен')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('day and week share aggregates and changing the day preserves the week total', async ({ page }) => {
  const days = []
  page.on('request', req => {
    if (req.url().includes('/expenses/daily?')) days.push(req.url())
  })
  await page.goto('/')
  await button(page, 'История').click()
  await expect.poll(() => days.length).toBe(1)
  await button(page, 'Неделя').click()
  await expect(week(page).getByRole('button', { disabled: true })).toHaveCount(6)
  await expect(page.locator('[aria-live="polite"]').first()).toContainText(/1\s?000/)
  expect(days).toHaveLength(1)
  await button(page, 'Предыдущая неделя').click()
  const monday = week(page).getByRole('button').first()
  await monday.click()
  await expect(monday).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[aria-live="polite"]').first()).toContainText(/5\s?640/)
  await monday.press('ArrowRight')
  await expect(week(page).getByRole('button').nth(1)).toBeFocused()
  await expect(page.locator('[aria-live="polite"]').first()).toContainText(/5\s?640/)
  expect(days).toHaveLength(2)
})

test('search filters loaded rows and does not steal focus on return', async ({ page, isMobile }) => {
  await page.goto('/')
  await button(page, 'История').click()
  const search = page.getByRole('searchbox')
  if (isMobile) await button(page, 'Поиск по операциям').click()
  else await search.focus()
  await expect(search).toBeFocused()
  await search.fill('коФ')
  await expect(page.getByText('Найдено: 1')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Кофе/ })).toBeVisible()
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await search.press('Escape')
  await button(page, 'Главная').click()
  await button(page, 'История').click()
  await expect(button(page, 'День')).toBeVisible()
  if (isMobile) await expect(search).toBeHidden()
  else await expect(search).not.toBeFocused()
})

test('week spanning New Year distinguishes missing totals, zero and future dates', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-01T10:00:00+03:00'))
  let fail = true
  await page.route(/\/api\/expenses\/daily\?/, route => fail
    ? route.fulfill({ status: 503, json: { error: 'Ошибка' } })
    : route.fulfill({ json: [{ date: '2026-12-31', amount: 125 }, { date: '2027-01-01', amount: 50 }] }))
  await page.goto('/')
  await button(page, 'История').click()
  await button(page, 'Неделя').click()
  await expect(page.getByRole('alert')).toContainText('итоги недели')
  await expect(week(page)).toHaveAccessibleName(/28.*2026.*3.*2027/)
  await expect(week(page).getByRole('button').first()).toHaveAccessibleName(/—/)
  fail = false
  await button(page, 'Повторить').click()
  await expect(week(page).getByRole('button').first()).toHaveAccessibleName(/0 ₽, без расходов/)
  await expect(week(page).getByRole('button', { disabled: true })).toHaveCount(2)
  await expect(page.getByText(/^175\s?₽$/)).toBeVisible()
})

test('narrow layouts keep totals, month controls and the last row reachable', async ({ page }) => {
  await page.route(/\/api\/stats\?/, route => route.fulfill({ json: {
    currentmonth: 1234567890123, daily: [{ date: '2026-11-16', amount: 2147483647 }],
  } }))
  await page.goto('/')
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    await expect(total(page)).toHaveText(/1\s?234\s?567\s?890\s?123/)
    const ribbon = page.locator('.qg-ribbon')
    expect(await ribbon.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    const row = page.getByRole('button', { name: /^Спортзал/ })
    await row.evaluate(el => el.scrollIntoView({ block: 'start' }))
    const box = await row.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual((await page.getByRole('navigation').boundingBox()).y)
    await button(page, 'Статистика').click()
    await expect(button(page, 'Следующий месяц')).toBeInViewport({ ratio: 1 })
    await button(page, 'Главная').click()
  }
})

test('currency menu dismisses on repeat and outside clicks and restores focus', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('dialog', { name: 'Валюта отображения' })
  await currency(page).click()
  await expect(menu).toBeVisible()
  await currency(page).click()
  await expect(menu).toBeHidden()
  await expect(currency(page)).toBeFocused()
  await currency(page).click()
  await page.mouse.click(10, 140)
  await expect(menu).toBeHidden()
  await expect(currency(page)).toBeFocused()
})

test('USD detail shows cents while the editor keeps the source roubles', async ({ page }) => {
  await page.goto('/')
  await currency(page).click()
  await page.getByRole('button', { name: /Доллар США/ }).click()
  await button(page, 'Статистика').click()
  const day = page.getByRole('button', { name: /^7 ноября/ })
  await expect(day).toHaveAccessibleName(/55,80\s?\$/)
  await day.press('Enter')
  const row = page.getByRole('button', { name: /^Спортзал/ })
  await expect(row).toHaveAccessibleName(/55,80\s?\$/)
  await row.click()
  await expect(page.getByLabel('Сумма в рублях')).toHaveValue(/4\s?500/)
})

test('week cache survives navigation and refreshes after a mutation', async ({ page }) => {
  let dailyCalls = 0
  await page.route(/\/api\/expenses\/daily\?/, route => {
    dailyCalls++
    return route.fulfill({ json: [{ date: '2026-11-16', amount: dailyCalls === 1 ? 1000 : 1320 }] })
  })
  await page.goto('/')
  await button(page, 'История').click()
  await button(page, 'Неделя').click()
  const sum = page.locator('[aria-live="polite"]').first()
  await expect(sum).toHaveText(/1\s?000\s?₽/)
  await button(page, 'Главная').click()
  await button(page, 'История').click()
  await expect(sum).toHaveText(/1\s?000\s?₽/)
  expect(dailyCalls).toBe(1)
  await button(page, 'Главная').click()
  await button(page, 'Добавить расход').click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  await form.getByLabel('Сумма в рублях').fill('320')
  await button(form, 'Добавить расход').click()
  await expect(form).toBeHidden()
  await button(page, 'История').click()
  await expect(sum).toHaveText(/1\s?320\s?₽/)
  expect(dailyCalls).toBe(2)
})
