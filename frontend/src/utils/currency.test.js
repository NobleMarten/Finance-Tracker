import assert from 'node:assert/strict'
import test from 'node:test'
import { convertRubToUsd, formatDisplayAmount, isValidRate, scaledHeroSize } from './currency.js'

test('validates exchange rates strictly', () => {
  assert.equal(isValidRate(0.0124), true)
  assert.equal(isValidRate(0), false)
  assert.equal(isValidRate(-1), false)
  assert.equal(isValidRate(NaN), false)
  assert.equal(isValidRate(null), false)
  assert.equal(isValidRate(undefined), false)
})

test('converts RUB to USD rounded to 2 decimal places', () => {
  // 43954 * (1 / 90) = 488.3777... -> 488.38
  assert.equal(convertRubToUsd(43954, 1 / 90), 488.38)
  assert.equal(convertRubToUsd(290, 1 / 90), 3.22)
  assert.equal(convertRubToUsd(0, 0.0124), 0)
  assert.equal(convertRubToUsd(500, null), null)
})

test('formats RUB and USD with split fractional parts and Russian comma', () => {
  const rubHero = formatDisplayAmount(43954, { currency: 'RUB', withSymbol: false })
  assert.equal(rubHero.fraction, '')
  assert.equal(rubHero.symbol, '')
  assert.equal(rubHero.srUnit, ' ₽')
  assert.match(rubHero.main, /^43\s954$/)

  const usdHero = formatDisplayAmount(43954, { currency: 'USD', rate: 1 / 90, withSymbol: false })
  assert.equal(usdHero.main, '488')
  assert.equal(usdHero.fraction, ',38')
  assert.equal(usdHero.symbol, '')
  assert.equal(usdHero.srUnit, ' $')

  const usdRow = formatDisplayAmount(290, { currency: 'USD', rate: 1 / 90, signed: true })
  assert.equal(usdRow.main, '−3')
  assert.equal(usdRow.fraction, ',22')
  assert.equal(usdRow.symbol, ' $')
})

test('falls back to RUB when USD is requested without a valid rate', () => {
  const fallback = formatDisplayAmount(1905, { currency: 'USD', rate: null })
  assert.match(fallback.main, /^1\s905$/)
  assert.equal(fallback.fraction, '')
  assert.equal(fallback.symbol, ' ₽')
})

test('masks amounts when hidden mode is enabled', () => {
  const hiddenHero = formatDisplayAmount(43954, { currency: 'RUB', hidden: true, withSymbol: false })
  assert.equal(hiddenHero.masked, true)
  assert.equal(hiddenHero.main, '••••')
  assert.equal(hiddenHero.text, 'Сумма скрыта')

  const hiddenRow = formatDisplayAmount(290, { currency: 'USD', rate: 0.012, hidden: true, signed: true })
  assert.equal(hiddenRow.main, '−•••')
})

test('scales hero font size down for long numbers and USD cents', () => {
  assert.equal(scaledHeroSize(43954, { currency: 'RUB' }), 49)
  assert.ok(scaledHeroSize(12345678, { currency: 'RUB' }) < 49)
  assert.ok(scaledHeroSize(12345678, { currency: 'USD', rate: 0.0124 }) >= 26)
})
