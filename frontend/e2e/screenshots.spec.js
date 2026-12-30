import { expect, test } from '@playwright/test'
import { mockApi } from './fixtures'

const output = process.env.SCREENSHOT_DIR || 'screenshots'
const shot = (page, testInfo, name) =>
  page.screenshot({ path: `${output}/${testInfo.project.name}/${name}.png`, fullPage: false })

const settle = (page) => page.waitForTimeout(900)

test('screens', async ({ page }, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile')
  await mockApi(page)
  await page.goto('/')
  await page.getByText('Последние операции').first().waitFor()
  await settle(page)
  await shot(page, testInfo, '01-home')

  if (mobile) {
    await page.getByRole('button', { name: /Период: Месяц/ }).click()
    await page.getByRole('option', { name: 'Неделя' }).click()
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Потрачено за неделю')
    await settle(page)
    await shot(page, testInfo, '02-home-week-open')
  }

  const go = async (label) => {
    if (mobile) await page.getByRole('navigation').getByRole('button', { name: label }).click()
    else await page.getByRole('navigation').getByRole('button', { name: label, exact: true }).click()
    await settle(page)
  }

  await go('История')
  await expect(page.getByText('Считаем итог…')).toHaveCount(0)
  await expect(page.locator('body')).toContainText(/1\s?000\s?₽/)
  await shot(page, testInfo, '03-history')
  await go('Статистика')
  await expect(page.getByRole('button', { name: 'Показать: крупные траты' })).toBeVisible()
  await page.waitForTimeout(600)
  await shot(page, testInfo, '04-stats')
  await page.getByRole('button', { name: 'Показать: крупные траты' }).first().click()
  await settle(page)
  await expect(page.getByRole('dialog').getByText('Спортзал')).toBeVisible()
  await shot(page, testInfo, '11-stats-drill')
  await page.keyboard.press('Escape')
  await settle(page)
  await go('Главная')

  const add = page.getByRole('button', { name: 'Добавить расход', exact: true })
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  await add.click()
  await form.getByRole('button', { name: 'Повторить', exact: true }).click()
  await expect(form.getByLabel('Сумма в рублях')).toHaveValue(/\d/)
  await settle(page)
  await shot(page, testInfo, '12-repeat')
  await page.keyboard.press('Escape')
  await settle(page)

  await add.click()
  const yesterday = form.getByRole('button', { name: 'Вчера', exact: true })
  await yesterday.click()
  await expect(yesterday).toHaveAttribute('aria-pressed', 'true')
  await settle(page)
  await shot(page, testInfo, '13-yesterday')
  await page.keyboard.press('Escape')
  await settle(page)

  await page.getByRole('button', { name: mobile ? 'Добавить расход' : 'Добавить', exact: true }).first().click()
  await settle(page)
  await shot(page, testInfo, '05-add')
  await page.keyboard.press('Escape')
  await settle(page)

  await page.getByRole('button', { name: /^Кофе Сегодня, 09:12/ }).first().click()
  await settle(page)
  await shot(page, testInfo, '09-edit')
  await page.keyboard.press('Escape')
  await settle(page)

  await page.getByRole('button', { name: 'Профиль' }).first().click()
  await settle(page)
  await shot(page, testInfo, '06-profile')
  await page.getByRole('button', { name: 'API-токены' }).click()
  await page.waitForTimeout(1200)
  await shot(page, testInfo, '10-tokens')
})

test('auth', async ({ page }, testInfo) => {
  await mockApi(page, { signedIn: false })
  await page.goto('/login')
  await settle(page)
  await shot(page, testInfo, '07-login')
  await page.goto('/register')
  await settle(page)
  await shot(page, testInfo, '08-register')
})
