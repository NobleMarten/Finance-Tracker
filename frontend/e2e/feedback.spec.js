import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const stats = page => page.getByRole('navigation').getByRole('button', { name: 'Статистика' }).click()

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.addInitScript(() => {
    window.pulses = []
    Object.defineProperty(navigator, 'vibrate', { value: ms => window.pulses.push(ms) })
  })
  await page.goto('/')
})

test('heatmap shows the yearly peak and opens its transactions without refetching analytics', async ({ page }) => {
  let calls = 0
  page.on('request', req => { if (new URL(req.url()).pathname === '/api/analytics') calls++ })
  await stats(page)
  await button(page, 'Тепловая карта года').click()
  await expect(page.getByText('Меньше', { exact: true })).toBeVisible()
  await expect(page.getByText('Больше', { exact: true })).toBeVisible()
  const peak = page.getByRole('button', { name: /Максимум.*7 ноября/ })
  await expect(peak).toContainText(/4\s?500\s?₽/)
  await peak.click()
  await expect(page.getByRole('dialog', { name: 'Суббота, 7 ноября', exact: true })).toBeVisible()
  expect(calls).toBe(1)
})

test('selection has one short pulse and reduced motion leaves charts still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await stats(page)
  await page.evaluate(() => { window.pulses = [] })
  await button(page, 'Тепловая карта года').click()
  expect(await page.evaluate(() => window.pulses)).toEqual([10])
  const year = page.getByRole('group', { name: /Тепловая карта трат/ })
  await year.getByRole('button', { name: /^7 ноября/ }).click()
  expect(await page.evaluate(() => window.pulses)).toEqual([10, 10])
  await button(page, 'Столбцы по дням').click()
  await expect(page.locator('.qg-bar').first()).toHaveCSS('animation-name', 'none')
})

test('daily bars grow once and remain steady on selection', async ({ page }) => {
  await stats(page)
  const chart = page.getByRole('group', { name: /Траты по дням/ })
  await chart.scrollIntoViewIfNeeded()
  const bar = chart.locator('.qg-bar').first()
  await expect(bar).toHaveCSS('animation-name', 'qg-rise')
  await bar.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  await chart.getByRole('button', { name: /^7 ноября/ }).click()
  expect(await bar.evaluate(el => el.getAnimations().length)).toBe(0)
})

test('latest heatmap day stays reachable on resize and shows the selected currency', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.app-frame')).toBeVisible()
  await page.getByRole('button', { name: /изменить валюту/ }).click()
  await page.getByRole('button', { name: /Доллар США/ }).click()
  await stats(page)
  await button(page, 'Тепловая карта года').click()
  const year = page.getByRole('group', { name: /Тепловая карта трат/ })
  await year.scrollIntoViewIfNeeded()
  await page.setViewportSize({ width: 320, height: 568 })
  const latest = year.getByRole('button', { name: /^16 ноября/ })
  await year.scrollIntoViewIfNeeded()
  await expect(latest).toBeInViewport({ ratio: 0.99 })
  await expect(page.getByRole('button', { name: /Максимум.*7 ноября/ })).toContainText(/55,80\s?\$/)
  await latest.click()
  await expect(page.getByRole('button', { name: /Траты за 16 ноября/ })).toBeVisible()
})
