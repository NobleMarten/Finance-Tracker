import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'

const btn = (page, name) => page.getByRole('button', { name, exact: true })
const settings = page => page.getByRole('dialog', { name: 'Внешний вид и поведение' })

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.goto('/')
  await expect(page.getByRole('tabpanel')).toContainText(/12\s?530/)
})

test('personal preferences persist without fetching reports or duplicating shortcuts', async ({ page }) => {
  const calls = []
  page.on('request', req => { if (/\/api\/(stats|analytics|expenses)/.test(req.url())) calls.push(req.url()) })
  await btn(page, 'Настройки').click()
  const dialog = settings(page)
  await dialog.getByText('Вино', { exact: true }).click()
  await btn(dialog, 'Неделя').click()
  await btn(dialog, '3').click()
  await btn(dialog, 'Компактно').click()
  await dialog.getByRole('switch', { name: 'Анимация сумм' }).click()
  await expect(dialog.getByLabel(/^Действие /)).toHaveCount(0)
  await btn(dialog, 'Закрыть').click()
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Потрачено за неделю')
  expect(calls).toEqual([])
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'd')
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Потрачено за неделю')
  await expect(page.locator('.qg-quick-panel button')).toHaveAccessibleName('Добавить расход')
  await expect(page.locator('.qg-total [data-count]')).toHaveCount(0)
  await expect(page.locator('.qg-tx-row')).toHaveCount(3)
  await expect(page.locator('.qg-tx-row').first()).toHaveCSS('padding-top', '4px')
  await btn(page, 'Статистика').click()
  await expect(page.getByRole('button', { name: 'Тепловая карта года' })).toBeVisible()
})

test('compact phone can reach settings and disable vibration', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(page.locator('.app-frame')).toBeVisible()
  await page.evaluate(() => {
    window.pulses = []
    Object.defineProperty(navigator, 'vibrate', { value: ms => window.pulses.push(ms) })
  })
  await btn(page, 'Настройки').click()
  const dialog = settings(page)
  await dialog.getByRole('switch', { name: 'Тактильная отдача' }).click()
  await btn(dialog, '10').scrollIntoViewIfNeeded()
  await expect(btn(dialog, '10')).toBeInViewport()
  await btn(dialog, 'Закрыть').click()
  await page.evaluate(() => { window.pulses = [] })
  await btn(page, 'История').click()
  expect(await page.evaluate(() => window.pulses)).toEqual([])
})

test('settings handle unsupported vibration and corrupt preferences', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined })
    localStorage.setItem('ft_preferences', JSON.stringify({ actions: ['add', 'add', 'x', 'y'], recent: -1 }))
  })
  await page.reload()
  await expect(page.locator('.qg-quick-panel button')).toHaveCount(1)
  const shots = process.env.SETTINGS_SHOTS
  await expect(page.getByRole('tabpanel')).toContainText(/12\s?530/)
  await expect(page.locator('.qg-total [data-count]')).toHaveCount(0)
  if (shots) await page.screenshot({ path: `${shots}/home-${page.viewportSize().width}.png`, scale: 'css', animations: 'disabled' })
  await btn(page, 'Настройки').click()
  const dialog = settings(page)
  await expect(dialog.getByRole('switch', { name: 'Тактильная отдача' })).toBeDisabled()
  await expect(dialog.getByText('Браузер не поддерживает вибрацию кнопок')).toBeVisible()
  if (shots) {
    await dialog.evaluate(el => Promise.all(el.getAnimations().map(anim => anim.finished)))
    await page.screenshot({ path: `${shots}/settings-${page.viewportSize().width}.png`, scale: 'css', animations: 'disabled' })
    await btn(dialog, '10').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${shots}/settings-bottom-${page.viewportSize().width}.png`, scale: 'css', animations: 'disabled' })
  }
})
