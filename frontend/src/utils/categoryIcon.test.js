import assert from 'node:assert/strict'
import test from 'node:test'
import { getCategoryMeta } from './categoryIcon.js'

test('maps known Russian titles to QuietGlass category icons', () => {
  assert.equal(getCategoryMeta('Кофе').key, 'coffee')
  assert.equal(getCategoryMeta('ВкусВилл').key, 'groceries')
  assert.equal(getCategoryMeta('Продукты').key, 'groceries')
  assert.equal(getCategoryMeta('Метро').key, 'transit')
  assert.equal(getCategoryMeta('Ужин').key, 'dining')
  assert.equal(getCategoryMeta('Обед').key, 'dining')
  assert.equal(getCategoryMeta('Такси').key, 'taxi')
  assert.equal(getCategoryMeta('Кроссовки').key, 'shopping')
})

test('uses neutral icon for untitled or uncategorized expenses', () => {
  assert.equal(getCategoryMeta('').key, 'neutral')
  assert.equal(getCategoryMeta(null).key, 'neutral')
  assert.equal(getCategoryMeta('Связь').key, 'neutral')
  assert.equal(getCategoryMeta('Кино').key, 'neutral')
})
