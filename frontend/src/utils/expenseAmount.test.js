import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAmount } from './expenseAmount.js'

test('whole roubles, including the database limit', () => {
  assert.equal(parseAmount('1'), 1)
  assert.equal(parseAmount('0320'), 320)
  assert.equal(parseAmount('2147483647'), 2147483647)
})

test('rejects fractions, zero, incomplete input and overflow without rounding', () => {
  for (const text of ['', '0', '00', '0.1', '12.', '12,5', '12.5', '.5', '-2', '1e3', '2 3', '2147483648', '99999999999']) {
    assert.equal(parseAmount(text), null, text)
  }
})
