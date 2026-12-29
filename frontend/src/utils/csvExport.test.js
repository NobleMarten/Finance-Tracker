import test from 'node:test'
import assert from 'node:assert/strict'
import { buildExpensesCsv, fetchAllExpensesForExport } from './csvExport.js'

const row = { id: 3, spent_at: '2026-11-16T09:12:00', amount: 320, title: 'Кофе, "раф"\nсо льдом' }
const cursor = { id: 3, spent_at: '2026-11-16T09:12:00.123456+03:00' }

test('UTF-8 BOM, Russian header, local time, raw RUB and RFC 4180 quoting', () => {
  const header = '\uFEFFДата,Время,Сумма (RUB),Категория,Описание\r\n'
  assert.equal(buildExpensesCsv([]), header)
  assert.equal(buildExpensesCsv([row, { ...row, title: 'Untitled' }]),
    header + '2026-11-16,09:12,320,Кофе и чай,"Кофе, ""раф""\nсо льдом"\r\n2026-11-16,09:12,320,Другое,\r\n')
  assert.throws(() => buildExpensesCsv([{ ...row, amount: '=1' }]))
})

test('neutralizes formulas including whitespace and leading control characters', () => {
  for (const title of [' =1', '+cmd', ' -2', '@name', '\ttext', '\u00a0+1']) {
    assert.ok(buildExpensesCsv([{ ...row, title }]).endsWith(",'" + title + '\r\n'))
  }
  assert.ok(buildExpensesCsv([{ ...row, title: '\rtext' }]).endsWith(',"\'\rtext"\r\n'))
  assert.ok(buildExpensesCsv([{ ...row, title: '=SUM(1,2)' }]).endsWith(',"\'=SUM(1,2)"\r\n'))
})

test('export follows exact cursors, accepts both page formats and removes overlap', async () => {
  const calls = []
  const older = { ...row, id: 2 }
  const result = await fetchAllExpensesForExport(async options => {
    calls.push(options)
    return options.cursor ? { items: [row, older], next_cursor: null } : { expense: [row], next_cursor: cursor }
  })
  assert.deepEqual(result, [row, older])
  assert.deepEqual(calls, [{ limit: 100, cursor: null }, { limit: 100, cursor }])
  assert.deepEqual(await fetchAllExpensesForExport(async () => ({ expense: null })), [])
})

test('stops on cursor cycles, non-advancing pages, malformed pages and network errors', async () => {
  let n = 0
  await assert.rejects(fetchAllExpensesForExport(async () => ({
    items: [{ id: ++n }], next_cursor: n === 2 ? { ...cursor, id: 2 } : cursor,
  })), /Повторная/)
  assert.equal(n, 3)
  for (const page of [{}, { items: [], next_cursor: cursor }, { items: [row], next_cursor: {} }]) {
    await assert.rejects(fetchAllExpensesForExport(async () => page))
  }
  await assert.rejects(fetchAllExpensesForExport(async () => { throw new Error('offline') }), /offline/)
})
