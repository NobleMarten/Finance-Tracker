import { test, expect } from '@playwright/test'
import { mockApi } from './fixtures'

const SHOTS_DIR = 'screenshots/stage9-acceptance'

const THEMES = [
  { id: 'a', label: 'Океан', top: '#060a10' },
  { id: 'b', label: 'Закат', top: '#0c070c' },
  { id: 'c', label: 'Лаванда', top: '#08070b' },
  { id: 'd', label: 'Вино', top: '#070607' },
]

const btn = (root, name) => root.getByRole('button', { name, exact: true })
const settingsDialog = page => page.getByRole('dialog', { name: 'Внешний вид и поведение' })
const navBtn = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true })

/** Computes WCAG relative luminance contrast between two hex/rgb CSS color strings. */
async function measureThemeContrast(page) {
  return page.evaluate(() => {
    const parseColor = (raw) => {
      const value = raw.trim()
      if (value.startsWith('#')) {
        const hex = value.slice(1)
        const n = parseInt(hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex, 16)
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      }
      const m = value.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/)
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0]
    }
    const luminance = ([r, g, b]) => {
      const ch = [r, g, b].map(v => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
    }
    const ratio = (c1, c2) => {
      const l1 = luminance(c1)
      const l2 = luminance(c2)
      return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2))
    }
    const style = getComputedStyle(document.documentElement)
    const surface = parseColor(style.getPropertyValue('--qg-surface'))
    const primary = parseColor(style.getPropertyValue('--qg-primary'))
    const secondary = parseColor(style.getPropertyValue('--qg-secondary'))
    const quiet = parseColor(style.getPropertyValue('--qg-quiet'))
    return {
      primary: ratio(primary, surface),
      secondary: ratio(secondary, surface),
      quiet: ratio(quiet, surface),
    }
  })
}

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await page.goto('/')
  await expect(page.getByRole('tabpanel')).toContainText(/12\s?530/)
})

test('stage 9.2: Home and Settings across viewports and 4 themes without overflow', async ({ page, isMobile }) => {
  const viewports = isMobile
    ? [
        { width: 320, height: 568 },
        { width: 375, height: 812 },
        { width: 390, height: 844 },
        { width: 430, height: 932 },
      ]
    : [{ width: 1440, height: 900 }]

  for (const vp of viewports) {
    await page.setViewportSize(vp)
    const tag = `${vp.width}x${vp.height}`

    // Verify no horizontal page scroll and top controls stay inside viewport.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const gear = btn(page, 'Настройки')
    const gearBox = await gear.boundingBox()
    expect(gearBox.x + gearBox.width).toBeLessThanOrEqual(vp.width)

    // Verify all 4 quick-action buttons fit inside viewport width without overlapping.
    const quickBoxes = await page.locator('.qg-quick-panel button').evaluateAll(els =>
      els.map(el => {
        const r = el.getBoundingClientRect()
        return { x: r.x, right: r.right, width: r.width }
      }),
    )
    expect(quickBoxes).toHaveLength(4)
    for (let i = 0; i < quickBoxes.length; i++) {
      expect(quickBoxes[i].x).toBeGreaterThanOrEqual(0)
      expect(quickBoxes[i].right).toBeLessThanOrEqual(vp.width + 0.5)
      if (i > 0) expect(quickBoxes[i].x).toBeGreaterThanOrEqual(quickBoxes[i - 1].right - 1)
    }

    // Open Settings and check all 4 themes, readability, bottom reachability, and overflow.
    await gear.click()
    const dialog = settingsDialog(page)
    await expect(dialog).toBeVisible()

    for (const theme of THEMES) {
      await dialog.getByText(theme.label, { exact: true }).click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme.id)
      await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', theme.top)

      const contrast = await measureThemeContrast(page)
      expect(contrast.primary).toBeGreaterThanOrEqual(7)
      expect(contrast.secondary).toBeGreaterThanOrEqual(4.5)
      expect(contrast.quiet).toBeGreaterThanOrEqual(4.5)

      // Sheet itself has zero horizontal scroll.
      expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)

      if (vp.width === 320 || vp.width === 390 || vp.width === 1440 || theme.id === 'd') {
        await dialog.evaluate(el => {
          const scroller = el.querySelector('.overflow-y-auto')
          if (scroller) scroller.scrollTop = 0
        })
        await page.screenshot({
          path: `${SHOTS_DIR}/settings-${tag}-theme-${theme.id}.png`,
          scale: 'css',
          animations: 'disabled',
        })
      }

      // Reach the last setting (Action 4 + footer note) inside the sheet.
      const lastAction = dialog.getByLabel('Действие 4')
      const footer = dialog.getByText('Настройки сохраняются на этом устройстве')
      await footer.scrollIntoViewIfNeeded()
      await expect(lastAction).toBeInViewport()
      await expect(footer).toBeInViewport()

      if ((vp.width === 320 || vp.width === 375) && theme.id === 'd') {
        await page.screenshot({
          path: `${SHOTS_DIR}/settings-bottom-${tag}-theme-${theme.id}.png`,
          scale: 'css',
          animations: 'disabled',
        })
      }
    }

    // Close via Close button and confirm focus returns to Settings trigger.
    await btn(dialog, 'Закрыть').click()
    await expect(dialog).toBeHidden()
    await expect(gear).toBeFocused()

    // Capture Home in theme d (Вино) and theme a (Океан) on every viewport, plus b/c on 320/390/1440.
    await page.screenshot({
      path: `${SHOTS_DIR}/home-${tag}-theme-d.png`,
      scale: 'css',
      animations: 'disabled',
    })

    // Reopen Settings and test Escape dismissal + focus restoration + sync with ProfileSheet.
    await gear.click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(gear).toBeFocused()

    // Confirm ProfileSheet no longer duplicates theme selection.
    await btn(page, 'Профиль').click()
    const profile = page.getByRole('dialog', { name: 'Профиль' })
    await expect(profile).toBeVisible()
    await expect(profile.getByRole('radio')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(profile).toBeHidden()

    // Capture Home in themes a/b/c by switching via SettingsSheet.
    if (vp.width === 320 || vp.width === 390 || vp.width === 1440) {
      for (const theme of THEMES.slice(0, 3)) {
        await gear.click()
        await dialog.getByText(theme.label, { exact: true }).click()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme.id)
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
        await page.screenshot({
          path: `${SHOTS_DIR}/home-${tag}-theme-${theme.id}.png`,
          scale: 'css',
          animations: 'disabled',
        })
      }
    } else {
      await gear.click()
      await dialog.getByText('Океан', { exact: true }).click()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await page.screenshot({
        path: `${SHOTS_DIR}/home-${tag}-theme-a.png`,
        scale: 'css',
        animations: 'disabled',
      })
    }
  }
})

test('stage 9.3: preferences persist on reload with RUB/USD, privacy, add flow and zero extra fetches', async ({ page }) => {
  await btn(page, 'Настройки').click()
  const dialog = settingsDialog(page)

  // Configure non-default preferences per Stage 9.3 checklist.
  await btn(dialog, 'Неделя').click()
  await btn(dialog, '3').click()
  await btn(dialog, 'Компактно').click()
  await dialog.getByRole('switch', { name: 'Анимация сумм' }).click()

  // Swap occupied quick-action slots and confirm Add never disappears or duplicates.
  await dialog.getByLabel('Действие 1').selectOption('search')
  await expect(dialog.getByLabel('Действие 4')).toHaveValue('add')
  await dialog.getByLabel('Действие 2').selectOption('stats')
  await dialog.getByLabel('Действие 3').selectOption('history')

  const selectedValues = await dialog.locator('select').evaluateAll(els => els.map(el => el.value))
  expect(selectedValues).toEqual(['search', 'stats', 'history', 'add'])
  expect(new Set(selectedValues).size).toBe(4)

  await btn(dialog, 'Закрыть').click()
  await expect(dialog).toBeHidden()

  // Reload and confirm every preference persisted cleanly.
  await page.reload()
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Потрачено за неделю')
  await expect(page.locator('.qg-tx-row')).toHaveCount(3)
  await expect(page.locator('.qg-tx-row').first()).toHaveCSS('padding-top', '4px')
  await expect(page.locator('.qg-total [data-count]')).toHaveCount(0)

  const quickButtons = page.locator('.qg-quick-panel button')
  await expect(quickButtons).toHaveCount(4)
  const quickLabels = await quickButtons.evaluateAll(els => els.map(el => el.getAttribute('aria-label')))
  expect(new Set(quickLabels).size).toBe(4)
  expect(quickLabels[3]).toBe('Добавить расход')

  // Verify currency switch (RUB -> USD -> RUB) and privacy toggle do not trigger extra API fetches.
  const apiCalls = []
  page.on('request', req => {
    const pathname = new URL(req.url()).pathname
    if (/^\/api\/(stats|analytics|expenses|rate)/.test(pathname)) apiCalls.push(pathname)
  })

  const currencyBtn = page.getByRole('button', { name: /изменить валюту/ })
  await currencyBtn.click()
  await page.getByRole('button', { name: /Доллар США/ }).click()
  await expect(page.getByRole('tabpanel').locator('[aria-live]')).toContainText('$')
  await expect(page.locator('.qg-tx-row').first()).toContainText('$')

  await btn(page, 'Скрыть финансовые суммы').click()
  await expect(page.getByRole('tabpanel')).toContainText('••••')
  await expect(page.locator('.qg-tx-row').first()).not.toContainText(/[₽$]/)

  await btn(page, 'Показать финансовые суммы').click()
  await currencyBtn.click()
  await page.getByRole('button', { name: /Российский рубль/ }).click()
  await expect(page.getByRole('tabpanel').locator('[aria-live]')).toContainText('₽')

  expect(apiCalls).toEqual([])

  // Confirm moved "Добавить расход" button still works end-to-end.
  const posted = []
  page.on('request', req => {
    if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/expenses') {
      posted.push(req.postDataJSON().amount)
    }
  })
  await quickButtons.nth(3).click()
  const addDialog = page.getByRole('dialog', { name: 'Новый расход' })
  await expect(addDialog).toBeVisible()
  await addDialog.getByRole('textbox', { name: 'Сумма в рублях' }).fill('250')
  await btn(addDialog, 'Добавить расход').click()
  await expect(addDialog).toBeHidden()
  expect(posted).toEqual([250])
})

test('stage 9.3: charts and year heatmap work via mouse, touch and keyboard', async ({ page, isMobile }) => {
  let analyticsCalls = 0
  page.on('request', req => {
    if (new URL(req.url()).pathname === '/api/analytics') analyticsCalls++
  })

  await navBtn(page, 'Статистика').click()
  const barsGroup = page.getByRole('group', { name: /Траты по дням/ })
  await expect(barsGroup).toBeVisible()
  expect(analyticsCalls).toBe(1)

  if (isMobile) {
    // Touch modality on Stats daily bars, YearHeatmap and History Week bars.
    await barsGroup.getByRole('button', { name: /^7 ноября/ }).tap()
    const dayPill = page.getByRole('button', { name: 'Траты за 7 ноября' })
    await expect(dayPill).toBeVisible()
    await dayPill.tap()
    const dayDialog = page.getByRole('dialog', { name: 'Суббота, 7 ноября', exact: true })
    await expect(dayDialog).toBeVisible()
    await btn(dayDialog, 'Закрыть').tap()
    await expect(dayDialog).toBeHidden()

    await btn(page, 'Тепловая карта года').tap()
    const yearGroup = page.getByRole('group', { name: /Тепловая карта трат/ })
    await expect(yearGroup).toBeVisible()
    await yearGroup.getByRole('button', { name: /^7 ноября/ }).tap()
    await expect(page.getByRole('button', { name: 'Траты за 7 ноября' })).toBeVisible()
    await page.getByRole('button', { name: /Максимум.*7 ноября/ }).tap()
    await expect(dayDialog).toBeVisible()
    await btn(dayDialog, 'Закрыть').tap()
    await expect(dayDialog).toBeHidden()

    // Touch interaction on History -> Week chart.
    await navBtn(page, 'История').tap()
    await btn(page, 'Неделя').tap()
    await btn(page, 'Предыдущая неделя').tap()
    const weekTotal = page.locator('[aria-live="polite"]').first()
    await expect(weekTotal).toContainText(/5\s?640/)
    const weekBars = page.getByRole('group', { name: /Расходы по дням недели/ }).getByRole('button')
    await weekBars.first().tap()
    await expect(weekBars.first()).toHaveAttribute('aria-pressed', 'true')
    await expect(weekTotal).toContainText(/5\s?640/)
  } else {
    // Mouse hover + click modality on desktop.
    const bar7 = barsGroup.getByRole('button', { name: /^7 ноября/ })
    await bar7.hover()
    const dayPill = page.getByRole('button', { name: 'Траты за 7 ноября' })
    await expect(dayPill).toBeVisible()
    await dayPill.click()
    const dayDialog = page.getByRole('dialog', { name: 'Суббота, 7 ноября', exact: true })
    await expect(dayDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dayDialog).toBeHidden()

    // Mouse hover + click on 6-month trend (no "пока" marker on current month).
    const trendCurrent = page.getByRole('button', { name: /месяц идёт/ })
    await trendCurrent.hover()
    const trendPill = page.getByRole('button', { name: /^Открыть ноя/ })
    await expect(trendPill).toBeVisible()
    await expect(trendPill).not.toContainText(/пока/i)
    await expect(page.locator('body')).not.toContainText(/ноя\s+пока/i)

    // Mouse hover + click on YearHeatmap + peak button.
    await btn(page, 'Тепловая карта года').click()
    const yearGroup = page.getByRole('group', { name: /Тепловая карта трат/ })
    await yearGroup.getByRole('button', { name: /^7 ноября/ }).hover()
    await expect(page.getByRole('button', { name: 'Траты за 7 ноября' })).toBeVisible()
    await page.getByRole('button', { name: /Максимум.*7 ноября/ }).click()
    await expect(dayDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dayDialog).toBeHidden()
  }

  // Keyboard modality on both projects (Stats bars, YearHeatmap, History Week).
  await navBtn(page, 'Статистика').click()
  await btn(page, 'Столбцы по дням').click()
  await barsGroup.getByRole('button', { name: /^2 ноября/ }).press('ArrowRight')
  await expect(barsGroup.getByRole('button', { name: /^7 ноября/ })).toBeFocused()
  await page.keyboard.press('Enter')
  const dayDialog = page.getByRole('dialog', { name: 'Суббота, 7 ноября', exact: true })
  await expect(dayDialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dayDialog).toBeHidden()

  await btn(page, 'Тепловая карта года').click()
  const yearGroup = page.getByRole('group', { name: /Тепловая карта трат/ })
  await yearGroup.getByRole('button', { name: /^7 ноября/ }).press('Space')
  await expect(dayDialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dayDialog).toBeHidden()

  // No duplicate analytics fetches throughout all chart/heatmap interactions.
  expect(analyticsCalls).toBe(1)

  // Keyboard navigation on History Week bars (previous full week so all 7 days are selectable).
  await navBtn(page, 'История').click()
  await btn(page, 'Неделя').click()
  await btn(page, 'Предыдущая неделя').click()
  const weekButtons = page.getByRole('group', { name: /Расходы по дням недели/ }).getByRole('button')
  await weekButtons.first().focus()
  await weekButtons.first().press('ArrowRight')
  await expect(weekButtons.nth(1)).toBeFocused()
  await weekButtons.nth(1).press('End')
  await expect(weekButtons.last()).toBeFocused()
  await weekButtons.last().press('Home')
  await expect(weekButtons.first()).toBeFocused()
})

test('block A.1 & infinite scroll: auto-loads next cursor on scroll, jumps to older month, pauses on error', async ({ page }) => {
  // 1. Complete list renders zero technical row count and zero pagination footer.
  await navBtn(page, 'История').click()
  await expect(page.getByText(/Загружено трат/)).toHaveCount(0)
  await expect(page.locator('[data-pagination-sentinel]')).toHaveCount(0)

  await navBtn(page, 'Статистика').click()
  await btn(page, 'Показать: крупные траты').first().click()
  const drill = page.getByRole('dialog', { name: 'Крупные траты' })
  await expect(drill.getByText('Спортзал')).toBeVisible()
  await expect(drill.getByText(/Загружено трат/)).toHaveCount(0)
  await page.keyboard.press('Escape')

  // 2. Multi-page November + direct range jump to September + error-loop protection.
  const novPage1 = Array.from({ length: 25 }, (_, i) => ({
    id: 300 - i,
    title: `Операция ${i + 1}`,
    amount: 200 + i,
    spent_at: `2026-11-${String(16 - Math.floor(i / 4)).padStart(2, '0')}T${String(18 - (i % 4)).padStart(2, '0')}:00:00+03:00`,
  }))
  const novCursor = { id: novPage1[novPage1.length - 1].id, spent_at: novPage1[novPage1.length - 1].spent_at }
  const novPage2 = [{ id: 250, title: 'Страховка авто', amount: 6400, spent_at: '2026-11-03T12:00:00+03:00' }]
  const sepPage = [{ id: 150, title: 'Билеты в Казань', amount: 8900, spent_at: '2026-09-14T15:00:00+03:00' }]

  let failCursor = true
  let cursorAttempts = 0
  let sepRequests = 0

  await page.route(/\/api\/expenses\?/, route => {
    const params = new URL(route.request().url()).searchParams
    const from = params.get('from')
    const cursorId = params.get('cursor_id')

    // Direct range jump to September 2026.
    if (from && (from.startsWith('2026-08-31') || from.startsWith('2026-09-01'))) {
      sepRequests += 1
      return route.fulfill({ json: { items: sepPage, next_cursor: null } })
    }

    // Cursor page 2 inside November 2026.
    if (cursorId) {
      cursorAttempts += 1
      if (failCursor) {
        return route.fulfill({ status: 503, json: { error: 'Временная ошибка сети' } })
      }
      return route.fulfill({ json: { items: novPage2, next_cursor: null } })
    }

    // Initial page 1 (global or November range).
    return route.fulfill({ json: { items: novPage1, next_cursor: novCursor } })
  })

  await page.reload()
  await navBtn(page, 'История').click()
  await btn(page, 'Месяц').click()
  await expect(page.getByText('Операция 1', { exact: true }).first()).toBeVisible()

  // Scroll sentinel into view -> IntersectionObserver auto-fires once, hits 503, and pauses (no infinite loop).
  await page.locator('[data-pagination-sentinel]').scrollIntoViewIfNeeded()
  await expect(btn(page, 'Повторить загрузку')).toBeVisible()
  await page.waitForTimeout(250)
  expect(cursorAttempts).toBe(1)

  // Recover network and retry -> loads page 2 and removes sentinel.
  failCursor = false
  await btn(page, 'Повторить загрузку').click()
  await expect(page.getByText('Страховка авто')).toBeVisible()
  await expect(page.locator('[data-pagination-sentinel]')).toHaveCount(0)

  // Direct jump to September 2026 (2 months back) fetches September directly via from/to.
  await page.getByRole('button', { name: 'Предыдущий период' }).click()
  await page.getByRole('button', { name: 'Предыдущий период' }).click()
  await expect(page.getByText('Билеты в Казань')).toBeVisible()
  expect(sepRequests).toBeGreaterThanOrEqual(1)

  // Clean multi-page auto-scroll without error: switch back to November and verify auto-load on scroll.
  await page.getByRole('button', { name: 'Следующий период' }).click()
  await page.getByRole('button', { name: 'Следующий период' }).click()
  await expect(page.getByText('Операция 1', { exact: true }).first()).toBeVisible()
  await page.locator('[data-pagination-sentinel]').scrollIntoViewIfNeeded()
  await expect(page.getByText('Страховка авто')).toBeVisible()
  await expect(page.getByText(/Загружено трат/)).toHaveCount(0)
})

test('block A.2: smart title chips fill description in one tap without focusing input and fit 320x568', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByRole('button', { name: 'Добавить расход', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Новый расход' })
  const save = btn(form, 'Добавить расход')
  await expect(save).toBeInViewport({ ratio: 1 })

  const chips = form.getByRole('group', { name: 'Частые названия' })
  await expect(chips).toBeVisible()
  const coffeeChip = btn(chips, 'Кофе')
  await expect(coffeeChip).toBeVisible()

  const posted = []
  page.on('request', req => {
    if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/expenses') {
      posted.push(req.postDataJSON())
    }
  })

  for (const digit of ['3', '5', '0']) {
    await btn(form, digit).click()
  }
  await coffeeChip.click()
  await expect(coffeeChip).toHaveAttribute('aria-pressed', 'true')
  const descInput = form.getByRole('textbox', { name: 'Описание', exact: true })
  await expect(descInput).toHaveValue('Кофе')
  await expect(descInput).not.toBeFocused()

  await save.click()
  await expect(form).toBeHidden()
  expect(posted).toEqual([{ title: 'Кофе', amount: 350 }])
})

test('block A.4: delete toast offers Undo and restores the deleted expense with original timestamp', async ({ page }) => {
  let rows = [{ id: 100, title: 'Кофе', amount: 320, spent_at: '2026-11-16T09:12:00+03:00' }]
  let restoredPayload = null
  await page.route(/\/api\/expenses(\?.*)?$/, route => {
    if (route.request().method() === 'POST') {
      restoredPayload = route.request().postDataJSON()
      const created = { id: 201, user_id: 1, ...restoredPayload }
      rows = [created]
      return route.fulfill({ status: 201, json: created })
    }
    return route.fulfill({ json: { items: rows, next_cursor: null } })
  })
  await page.route('**/api/expenses/100', route => {
    if (route.request().method() === 'DELETE') {
      rows = []
      return route.fulfill({ status: 204 })
    }
    return route.fallback()
  })

  await page.reload()
  await page.getByRole('button', { name: /^Кофе/ }).first().click()
  const form = page.getByRole('dialog', { name: 'Изменить расход' })
  await form.getByLabel('Удалить расход').click()
  await form.getByLabel('Подтвердить удаление').click()
  await expect(form).toBeHidden()
  await expect(page.getByText('Трата удалена')).toBeVisible()
  const undo = btn(page, 'Отменить')
  await expect(undo).toBeVisible()
  await expect(page.getByRole('button', { name: /^Кофе/ })).toHaveCount(0)

  await undo.click()
  await expect(page.getByText('Трата восстановлена')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Кофе/ }).first()).toBeVisible()
  expect(restoredPayload).toEqual({
    title: 'Кофе',
    amount: 320,
    spent_at: '2026-11-16T09:12:00+03:00',
  })
})
