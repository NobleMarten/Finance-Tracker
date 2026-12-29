import test from 'node:test'
import assert from 'node:assert/strict'
import { computeBudgetPace, validBudget } from './budgetPace.js'
import { MAX_AMOUNT } from './expenseAmount.js'

test('budgets are whole roubles within the supported range', () => {
  for (const v of [0, -1, null, '5000', 0.5, MAX_AMOUNT + 1, Infinity]) assert.equal(validBudget(v), false)
  assert.ok(validBudget(1) && validBudget(MAX_AMOUNT))
  assert.equal(computeBudgetPace({ budgetRub: null, spentRub: 0 }), null)
})

test('pace includes today, floors the allowance and handles leap February', () => {
  assert.deepEqual(computeBudgetPace({ budgetRub: 2900, spentRub: 1000, now: new Date(2028, 1, 10) }), {
    remainingRub: 1900, overRub: 0, spentRatio: 10 / 29, elapsedRatio: 10 / 29,
    daysLeft: 20, dailyAllowanceRub: 95, status: 'calm',
  })
  const first = computeBudgetPace({ budgetRub: 1000, spentRub: 0, now: new Date(2026, 11, 1) })
  assert.equal(first.daysLeft, 31)
  assert.equal(first.dailyAllowanceRub, 32)
})

test('ahead of pace differs from overspending and the final day never divides by zero', () => {
  const pace = (spentRub, day) => computeBudgetPace({ budgetRub: 100, spentRub, now: new Date(2026, 1, day) })
  assert.equal(pace(51, 14).status, 'watch')
  assert.equal(pace(99, 28).dailyAllowanceRub, 1)
  assert.equal(pace(100, 28).status, 'calm')
  assert.deepEqual(pace(135, 28), {
    remainingRub: 0, overRub: 35, spentRatio: 1.35, elapsedRatio: 1,
    daysLeft: 1, dailyAllowanceRub: 0, status: 'over',
  })
})
