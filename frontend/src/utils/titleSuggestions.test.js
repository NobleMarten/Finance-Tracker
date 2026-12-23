import test from 'node:test'
import assert from 'node:assert/strict'
import { pickTitleSuggestions } from './titleSuggestions.js'

const NOW = Date.parse('2026-11-16T12:00:00+03:00')
const daysAgo = (d) => new Date(NOW - d * 86_400_000)

test('returns empty list for empty or untitled transactions', () => {
  assert.deepEqual(pickTitleSuggestions([], '', 4, NOW), [])
  assert.deepEqual(
    pickTitleSuggestions([
      { description: '', ts: daysAgo(0) },
      { description: '   ', ts: daysAgo(1) },
      { title: 'Untitled', ts: daysAgo(2) },
    ], '', 4, NOW),
    [],
  )
})

test('ranks titles by frequency and 30-day recency keeping latest spelling', () => {
  const rows = [
    { description: 'кофе', ts: daysAgo(10) },
    { description: 'Кофе', ts: daysAgo(0) },
    { description: 'Продукты', ts: daysAgo(1) },
    { description: 'Продукты', ts: daysAgo(5) },
    { description: 'Продукты', ts: daysAgo(40) }, // outside 30-day bonus window
    { description: 'Такси', ts: daysAgo(2) },
    { description: 'Кино', ts: daysAgo(3) },
    { description: 'Аптека', ts: daysAgo(4) },
  ]
  // Продукты: count 3 + recent 2 = 5
  // Кофе: count 2 + recent 2 = 4 (latest spelling "Кофе")
  // Такси: count 1 + recent 1 = 2 (latestTs 2 days ago)
  // Кино: count 1 + recent 1 = 2 (latestTs 3 days ago)
  assert.deepEqual(
    pickTitleSuggestions(rows, '', 4, NOW),
    ['Продукты', 'Кофе', 'Такси', 'Кино'],
  )
})

test('keeps base suggestions stable when query matches a visible chip', () => {
  const rows = [
    { description: 'Кофе', ts: daysAgo(0) },
    { description: 'Продукты', ts: daysAgo(1) },
    { description: 'Такси', ts: daysAgo(2) },
  ]
  assert.deepEqual(
    pickTitleSuggestions(rows, 'кофе', 4, NOW),
    ['Кофе', 'Продукты', 'Такси'],
  )
})

test('filters by prefix first and then substring for partial queries', () => {
  const rows = [
    { description: 'Кофе', ts: daysAgo(0) },
    { description: 'Московский кофе', ts: daysAgo(1) },
    { description: 'Кофейня', ts: daysAgo(2) },
    { description: 'Такси', ts: daysAgo(3) },
  ]
  assert.deepEqual(
    pickTitleSuggestions(rows, 'коф', 4, NOW),
    ['Кофе', 'Кофейня', 'Московский кофе'],
  )
})
