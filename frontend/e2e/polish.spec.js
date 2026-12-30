import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'

const button = (root, name) => root.getByRole('button', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockApi(page)
})

test('short expense sheet fits before any scroll and remains usable with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await button(page, 'Добавить расход').click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  const save = button(form, 'Добавить расход')
  await expect(save).toBeInViewport({ ratio: 1 })
  await button(form, '5').click()
  const description = form.getByRole('textbox', { name: 'Описание', exact: true })
  const initial = await description.boundingBox()
  await description.fill('Кино')
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 253 })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  const done = button(form, 'Готово')
  const box = await done.boundingBox()
  expect(box.y + box.height).toBeLessThanOrEqual(253)
  const submit = await save.boundingBox()
  expect(submit.y + submit.height).toBeLessThanOrEqual(253)
  await done.click()
  await page.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await expect.poll(() => description.boundingBox()).toEqual(initial)
  await expect(save).toBeInViewport({ ratio: 1 })
  expect(await form.evaluate(el => [...el.querySelectorAll('*')].every(node => !node.scrollTop))).toBe(true)
  await save.click()
  await expect(form).toBeHidden()
})

test('wine theme persists and updates the system colour before reload', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Настройки').click()
  await expect(page.getByRole('radio')).toHaveCount(5)
  await page.getByText('Вино', { exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Вино' })).toBeChecked()
  expect(await page.evaluate(() => localStorage.getItem('ft_theme'))).toBe('d')
  await expect(page.locator('meta[name=theme-color]').first()).toHaveAttribute('content', '#070607')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'd')
  await expect(page.locator('meta[name=theme-color]').last()).toHaveAttribute('content', '#070607')
})

test('mobile scrolling regions stop above the dock including the home indicator', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.addStyleTag({ content: ':root { --dock-inset: 34px }' })
  const nav = page.getByRole('navigation')
  for (const name of ['Главная', 'История', 'Статистика']) {
    await button(nav, name).click()
    await expect(button(nav, name)).toHaveAttribute('aria-current', 'page')
    const scroll = page.locator('.overflow-y-auto').first()
    const area = await scroll.boundingBox()
    const dock = await nav.boundingBox()
    expect(area.y + area.height).toBeLessThanOrEqual(dock.y)
    const tab = await button(nav, name).boundingBox()
    expect(tab.y + tab.height).toBeLessThanOrEqual(812 - 34)
    await scroll.evaluate(el => { el.scrollTop = el.scrollHeight })
    expect(await scroll.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
})

test('trend heading and selected amount fit the smallest stats card', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await button(page, 'Статистика').click()
  const heading = page.getByRole('heading', { name: 'Последние 6 месяцев' })
  await expect(heading).toBeVisible()
  const fits = () => heading.evaluate(el => el.scrollWidth <= el.clientWidth)
  expect(await fits()).toBe(true)
  await page.getByRole('button', { name: /месяц идёт/ }).click()
  await expect(page.getByRole('button', { name: /^Открыть ноя/ })).toBeVisible()
  expect(await fits()).toBe(true)
})

test('submit directly from description without closing the keyboard first', async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await button(page, 'Добавить расход').click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  await button(form, '7').click()
  await form.getByRole('textbox', { name: 'Описание', exact: true }).fill('Метро')
  await expect(button(form, 'Готово')).toBeVisible()
  const save = button(form, 'Добавить расход')
  const post = page.waitForRequest(request => request.method() === 'POST' && request.url().endsWith('/api/expenses'))
  if (isMobile) await save.tap()
  else await save.click()
  await expect(form).toBeHidden()
  expect((await post).postDataJSON()).toEqual({ title: 'Метро', amount: 7 })
})

test('all five palettes switch without fetching reports and keep the status bar in sync', async ({ page }) => {
  const calls = []
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) calls.push(request.url())
  })
  await page.goto('/')
  await expect(page.locator('.qg-tx-row').first()).toBeEnabled()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'e')
  await expect(page.locator('meta[name=theme-color]').first()).toHaveAttribute('content', '#dff0ff')
  await button(page, 'Профиль').click()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page, 'Настройки').click()
  const before = calls.slice()
  for (const [id, label, top] of [
    ['b', 'Закат', '#0c070c'], ['c', 'Лаванда', '#08070b'],
    ['d', 'Вино', '#070607'], ['a', 'Океан', '#060a10'],
    ['e', 'Небо', '#dff0ff'],
  ]) {
    await page.getByText(label, { exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', id)
    await expect(page.locator('meta[name=theme-color]').first()).toHaveAttribute('content', top)
    await expect(page.getByRole('radio', { name: label })).toBeChecked()
  }
  expect(calls).toEqual(before)
})
