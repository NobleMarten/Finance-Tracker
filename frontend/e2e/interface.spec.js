import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockApi(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Последние операции' })).toBeVisible()
})

const navigate = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
const amountField = page => page.getByRole('textbox', { name: 'Сумма в рублях' })

test('rejects fractional amounts and posts whole roubles from the keypad', async ({ page }) => {
  await page.getByRole('button', { name: /^(Добавить расход|Добавить)$/ }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Новый расход' })
  const amount = amountField(dialog)
  const submit = dialog.getByRole('button', { name: 'Добавить расход', exact: true })
  const posted = []
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/expenses') {
      posted.push(request.postDataJSON().amount)
    }
  })
  for (const value of ['12,5', '12.5', '0', '2147483648']) {
    await amount.fill(value)
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(submit).toBeDisabled()
    await amount.press('Enter')
  }
  await dialog.getByRole('button', { name: 'Очистить сумму' }).click()
  for (const name of ['3', '2', '0']) {
    await dialog.getByRole('button', { name, exact: true }).click()
  }
  await expect(amount).toHaveValue('320')
  await submit.click()
  await expect(dialog).toBeHidden()
  expect(posted).toEqual([320])
})

test('history edit is keyboard accessible and restores focus on cancel', async ({ page }) => {
  await navigate(page, 'История')
  const row = page.getByRole('button', { name: /^Кофе.*09:12/ })
  await row.focus()
  await row.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Изменить расход' })
  const save = dialog.getByRole('button', { name: 'Сохранить' })
  await expect(save).toBeDisabled()
  await amountField(dialog).fill('320.6')
  await expect(save).toBeDisabled()
  await amountField(dialog).fill('321')
  await expect(save).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
})

test('arrow keys select periods and themes, including after reload', async ({ page }) => {
  const month = page.getByRole('button', { name: 'Период: Месяц. Изменить' })
  await month.press('ArrowRight')
  await expect(page.getByRole('button', { name: 'Период: Неделя. Изменить' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('button', { name: 'Период: Сегодня. Изменить' })).toBeFocused()
  await page.getByRole('button', { name: 'Настройки' }).first().click()
  await page.getByRole('radio', { name: 'Океан' }).press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Закат' })).toBeChecked()
  const top = () => page.locator('html').evaluate(el => getComputedStyle(el).getPropertyValue('--mesh-top').trim())
  const meta = page.locator('meta[name="theme-color"][media*="max-width"]')
  await expect(meta).toHaveAttribute('content', await top())
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'b')
  await expect(meta).toHaveAttribute('content', await top())
})

test('keyboard opens spending days from both charts and expenses from details', async ({ page }) => {
  await navigate(page, 'Статистика')
  const bars = page.getByRole('group', { name: /Траты по дням/ })
  await bars.getByRole('button', { name: /^2 ноября/ }).press('ArrowRight')
  await expect(bars.getByRole('button', { name: /^7 ноября/ })).toBeFocused()
  await page.keyboard.press('Enter')
  const day = page.getByRole('dialog', { name: 'Суббота, 7 ноября', exact: true })
  const expense = day.getByRole('button', { name: /^Спортзал/ })
  const editor = page.getByRole('dialog', { name: 'Изменить расход' })
  await expense.press('Space')
  await expect(editor).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  await expect(expense).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(day).toBeHidden()
  await page.getByRole('button', { name: 'Тепловая карта года' }).click()
  const year = page.getByRole('group', { name: /Тепловая карта трат/ })
  await year.getByRole('button', { name: /^7 ноября/ }).press('Space')
  await expect(day).toBeVisible()
})

test('submit button stays reachable on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Новый расход' })
  await amountField(dialog).fill('120')
  const submit = dialog.getByRole('button', { name: 'Добавить расход', exact: true })
  await submit.scrollIntoViewIfNeeded()
  await expect(submit).toBeInViewport({ ratio: 0.99 })
  await submit.click()
  await expect(dialog).toBeHidden()
})

test('Escape closes only the calendar and restores the date trigger', async ({ page }) => {
  await page.getByRole('button', { name: /^(Добавить расход|Добавить)$/ }).first().click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  await form.getByRole('button', { name: /^Дата расхода/ }).click()
  const calendar = page.getByRole('dialog', { name: 'Выбор даты' })
  await expect(calendar.getByRole('button', { name: '16', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(calendar).toBeHidden()
  await expect(form.getByRole('button', { name: /^Дата расхода/ })).toBeFocused()
  await amountField(form).focus()
  await page.keyboard.type('320')
  await expect(amountField(form)).toHaveValue('320')
})

test('new expense hides both carets while typing', async ({ page }) => {
  await page.getByRole('button', { name: /^(Добавить расход|Добавить)$/ }).first().click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  for (const [field, text] of [[amountField(form), '320'], [form.getByRole('textbox', { name: 'Описание', exact: true }), 'Кофе']]) {
    await field.click()
    await page.keyboard.insertText(text)
    await expect(field).toBeFocused()
    await expect(field).toHaveValue(text)
    await expect(field).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)')
  }
})

test('keeps the home header below the iPhone status bar fade', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Safe area override requires CDP')
  await page.setViewportSize({ width: 402, height: 874 })
  const cdp = await page.context().newCDPSession(page)
  const profile = page.getByRole('button', { name: 'Профиль', exact: true })
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62 } })
  await expect.poll(async () => (await profile.boundingBox()).y, { timeout: 2000 }).toBeGreaterThanOrEqual(86)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0 } })
  await expect.poll(async () => (await profile.boundingBox()).y).toBe(39)
})

test('counts only the primary total and keeps its final value accessible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  for (const screen of ['Главная', 'История', 'Статистика']) {
    if (screen !== 'Главная') await navigate(page, screen)
    const total = page.locator('.qg-total')
    await expect(total.locator('[data-count]')).toBeVisible()
    const exact = await total.textContent()
    expect(exact).toMatch(/\d.*₽/)
    await expect(total.locator('[data-count]')).toHaveCount(0)
    await expect(total).toHaveText(exact)
    if (page.viewportSize().width < 1024) {
      const touch = { identifier: 1, clientX: 120, clientY: 100 }
      await total.dispatchEvent('touchstart', { touches: [touch] })
      await total.dispatchEvent('touchmove', { touches: [{ ...touch, clientY: 270 }] })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await total.dispatchEvent('touchend', { touches: [] })
      await expect(total.locator('[data-count]')).toBeVisible()
      await expect(total.locator('[data-count]')).toHaveCount(0)
      await expect(total).toHaveText(exact)
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await navigate(page, 'Главная')
  await expect(page.getByRole('tabpanel')).toContainText(/12\s?530/)
  await expect(page.locator('[data-count]')).toHaveCount(0)
})

test('touch viewport allows panning without pinch or double tap zoom', async ({ page }) => {
  if (!await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
    await expect(page.locator('html')).toHaveCSS('touch-action', 'auto')
    return
  }
  await expect(page.locator('html')).toHaveCSS('touch-action', 'pan-x pan-y')
  expect(await page.evaluate(() => document.dispatchEvent(new Event('gesturestart', { cancelable: true })))).toBe(false)
})
