import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'
import { expenses } from './design-data'

const button = (root, name) => root.getByRole('button', { name, exact: true })
const filters = page => page.getByRole('group', { name: 'Категории расходов' })
const selection = page => page.getByRole('group', { name: 'Выбранные операции' })
const pace = page => page.getByRole('region', { name: 'Темп трат' })
const select = page => button(page, 'Выбрать операции').click()
const usd = async page => {
  await page.getByRole('button', { name: /изменить валюту/ }).click()
  await page.getByRole('button', { name: /Доллар США/ }).click()
}
const open = async page => {
  await page.goto('/')
  await expect(page.getByRole('tabpanel')).toContainText(/12\s?530/)
}
const shot = async (page, name) => {
  if (process.env.SMART_UX_SHOTS) {
    await page.screenshot({ path: process.env.SMART_UX_SHOTS + '/' + name + '-' + page.viewportSize().width + '.png', scale: 'css' })
  }
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockApi(page)
})

test('recognition swaps the description icon without moving the field', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await button(page, 'Добавить расход').click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  const field = form.getByRole('textbox', { name: 'Описание', exact: true })
  await expect(button(form, 'Добавить расход')).toBeInViewport({ ratio: 1 })
  const icon = field.locator('..').locator('svg').first()
  const box = await field.boundingBox()
  const initial = await icon.innerHTML()
  await field.fill('Кино')
  await expect.poll(() => icon.innerHTML()).not.toBe(initial)
  expect(await field.boundingBox()).toEqual(box)
  await field.fill('Разное')
  await expect.poll(() => icon.innerHTML()).toBe(initial)
  expect(await field.boundingBox()).toEqual(box)
})

test('category filters and multi-select share the visible day, month and year rows', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await button(page, 'История').click()
  const chips = filters(page)
  const rows = page.locator('.qg-tx-row')
  const coffee = page.getByRole('button', { name: /^Кофе.*09:12/ })
  await expect(chips.getByRole('button').nth(1)).toContainText(/Такси и авто.*680\s?₽/)
  await expect(chips.getByRole('button').nth(2)).toContainText(/Кофе и чай.*320\s?₽/)
  await expect(coffee).not.toHaveAttribute('aria-pressed')
  await chips.getByRole('button', { name: /Кофе и чай/ }).click()
  await expect(rows).toHaveCount(1)
  await expect(coffee).toBeVisible()
  await button(chips, 'Все').click()
  await expect(rows).toHaveCount(2)
  await select(page)
  const bar = selection(page)
  await expect(bar).toBeInViewport({ ratio: 1 })
  if (isMobile) expect(await page.locator('.overflow-y-auto').first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await coffee.click()
  await expect(coffee).toHaveAttribute('aria-pressed', 'true')
  await expect(bar).toContainText(/1 трата.*320\s?₽/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await shot(page, 'selection')
  await button(bar, 'Выбрать все').click()
  await expect(bar).toContainText(/2 траты.*1\s?000\s?₽/)
  await button(bar, 'Сбросить').click()
  await expect(coffee).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  await expect(bar).toHaveCount(0)
  await expect(button(page, 'Выбрать операции')).toBeFocused()
  await chips.getByRole('button', { name: /Кофе и чай/ }).click()
  await select(page)
  await button(page, 'Месяц').click()
  await expect(bar).toHaveCount(0)
  await expect(button(chips, 'Все')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Год').click()
  await expect(chips.getByRole('button').nth(1)).toContainText(/Продукты.*8\s?360/)
  const groceries = chips.getByRole('button', { name: /Продукты/ })
  await groceries.click()
  await expect(rows).toHaveCount(3)
  await groceries.click()
  await expect(rows).toHaveCount(12)
  await select(page)
  await button(page, 'Предыдущий период').click()
  await expect(bar).toHaveCount(0)
  await button(page, 'Следующий период').click()
  await select(page)
  if (isMobile) await button(page, 'Поиск по операциям').click()
  else await page.getByRole('searchbox').focus()
  await expect(bar).toHaveCount(0)
  await page.getByRole('searchbox').fill('Такси')
  await expect(chips).toHaveCount(0)
  await expect(rows).toHaveCount(1)
  if (isMobile) expect(await page.locator('.overflow-y-auto').first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('remote period filters use their own loaded rows and sum selected amounts in USD', async ({ page }) => {
  await page.route(url => url.pathname === '/api/expenses', route => {
    const scoped = new URL(route.request().url()).searchParams.has('from')
    return route.fulfill({ json: scoped
      ? { expense: expenses.slice(0, 2), next_cursor: null }
      : { expense: [expenses[0]], next_cursor: { id: expenses[0].id, spent_at: expenses[0].spent_at } } })
  })
  await open(page)
  await usd(page)
  await button(page, 'История').click()
  await filters(page).getByRole('button', { name: /Такси и авто.*8,43\s?\$/ }).click()
  await expect(page.locator('.qg-tx-row')).toHaveCount(1)
  await select(page)
  await button(page, 'Выбрать все').click()
  await expect(selection(page)).toContainText(/1 трата.*8,43\s?\$/)
  await button(filters(page), 'Все').click()
  await page.getByRole('button', { name: /^Кофе.*09:12/ }).press('Space')
  await expect(selection(page)).toContainText(/2 траты.*12,40\s?\$/)
  await button(selection(page), 'Готово').click()
  await expect(selection(page)).toHaveCount(0)
})

test('local budget persists without extra requests, respects currency, month and privacy', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  const card = pace(page)
  await expect(card).toHaveCount(0)
  const calls = []
  page.on('request', req => { if (new URL(req.url()).pathname.startsWith('/api/')) calls.push(req.url()) })
  await button(page, 'Настройки').click()
  const dialog = page.getByRole('dialog')
  const field = dialog.getByLabel('Ориентир на месяц в рублях')
  await field.fill('2147483648')
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await field.fill('10000')
  await button(dialog, 'Закрыть').click()
  await expect(card).toContainText(/Сверх ориентира\s?2\s?530\s?₽/)
  await button(card, 'Настроить ориентир на месяц').click()
  await expect(field).toBeInViewport({ ratio: 1 })
  await button(dialog, '30 000').click()
  await shot(page, 'budget-setting')
  await button(dialog, 'Закрыть').click()
  await expect(card).toContainText(/Можно ~1\s?164\s?₽/)
  expect(calls).toEqual([])
  await page.reload()
  await expect(card).toContainText(/30\s?000\s?₽/)
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'pace')
  await usd(page)
  await expect(card).toContainText(/155,37\s?\$.*372,00\s?\$/)
  await button(page, 'Статистика').click()
  await expect(card).toContainText(/155,37\s?\$/)
  await button(page, 'Предыдущий месяц').click()
  await expect(card).toHaveCount(0)
  await button(page, 'Главная').click()
  await button(page, 'Скрыть финансовые суммы').click()
  for (const screen of ['Главная', 'Статистика', 'История']) {
    await button(page, screen).click()
    if (screen === 'История') {
      await select(page)
      await button(page, 'Выбрать все').click()
      await expect(selection(page)).toContainText('•••')
      await expect(filters(page)).toContainText('•••')
    } else {
      await expect(card).toContainText('•••')
      await expect(card.getByRole('progressbar')).toHaveCount(0)
    }
    await expect(page.locator('body')).not.toContainText(/\d\s*[₽$%]/)
  }
  await button(page, 'Главная').click()
  await button(card, 'Настроить ориентир на месяц').click()
  await button(dialog, 'Сбросить').click()
  await button(dialog, 'Закрыть').click()
  await expect(card).toHaveCount(0)
})

test('CSV downloads all pages in RUB with a local date and protected descriptions', async ({ page }) => {
  await open(page)
  await usd(page)
  const cursor = { id: expenses[0].id, spent_at: '2026-11-16T09:12:00.123456+03:00' }
  const pages = []
  let resume
  const pause = new Promise(resolve => { resume = resolve })
  await page.route(url => url.pathname === '/api/expenses', async route => {
    const params = new URL(route.request().url()).searchParams
    pages.push(Object.fromEntries(params))
    if (pages.length === 1) {
      await pause
      return route.fulfill({ json: { expense: [expenses[0]], next_cursor: cursor } })
    }
    return route.fulfill({ json: { expense: [{ ...expenses[1], title: '=1+2' }], next_cursor: null } })
  })
  await button(page, 'Профиль').click()
  const download = page.waitForEvent('download')
  await button(page, 'Скачать CSV').click()
  await expect(button(page, 'Готовим CSV…')).toBeDisabled()
  resume()
  const file = await download
  expect(file.suggestedFilename()).toBe('finance-tracker-2026-11-16.csv')
  expect(pages).toEqual([{ limit: '100' }, { limit: '100', cursor_id: String(cursor.id), cursor_spent_at: cursor.spent_at }])
  const content = await readFile(await file.path(), 'utf8')
  expect(content).toBe('\uFEFFДата,Время,Сумма (RUB),Категория,Описание\r\n' +
    '2026-11-16,09:12,320,Кофе и чай,Кофе\r\n' +
    "2026-11-16,08:40,680,Другое,'=1+2\r\n")
  await expect(page.getByText('Экспортировано 2 траты')).toBeVisible()
})

test('empty data and errors do not download partial CSVs', async ({ page }) => {
  await open(page)
  const downloads = []
  page.on('download', file => downloads.push(file))
  let empty = true
  await page.route(url => url.pathname === '/api/expenses', route => empty
    ? route.fulfill({ json: { expense: null, next_cursor: null } })
    : route.fulfill({ status: 500, body: 'error' }))
  await button(page, 'Профиль').click()
  await button(page, 'Скачать CSV').click()
  await expect(page.getByText('Пока нет трат для экспорта')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
  empty = false
  await button(page, 'Профиль').click()
  await button(page, 'Скачать CSV').click()
  await expect(page.getByText('Не удалось скачать CSV')).toBeVisible()
  expect(downloads).toEqual([])
})
