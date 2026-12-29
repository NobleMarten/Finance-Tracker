import assert from 'node:assert/strict'
import test from 'node:test'
import { categoryTotals, getCategoryMeta } from './categoryIcon.js'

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
  assert.equal(getCategoryMeta('Разное').key, 'neutral')
})

test('specific categories win over generic store and service names', () => {
  for (const [title, key] of [
    ['Кино', 'cinema'], ['Билеты в театр', 'entertainment'], ['Подписка Кинопоиск', 'subscription'],
    ['Автобус', 'transit'], ['Аптека 36,6', 'pharmacy'], ['Магазин одежды', 'clothing'],
    ['Кафе', 'coffee'], ['Спортзал', 'fitness'], ['Супермаркет', 'groceries'],
    ['Штраф', 'neutral'], ['Случайная запись', 'neutral'], ['Передача', 'neutral'],
  ]) assert.equal(getCategoryMeta(title).key, key, title)
})

test('all category labels are available for filters and CSV', () => {
  for (const [title, label] of [
    ['Spotify', 'Подписки'], ['Кино', 'Кино'], ['Театр', 'Досуг'], ['Лекарства', 'Аптека'],
    ['Врач', 'Здоровье'], ['Джинсы', 'Одежда'], ['Бассейн', 'Спорт'], ['Учебник', 'Книги и учёба'],
    ['ЖКХ', 'Дом и ЖКХ'], ['МТС', 'Связь'], ['Чай', 'Кофе и чай'], ['Хлеб', 'Продукты'],
    ['Метро', 'Транспорт'], ['Обед', 'Еда вне дома'], ['Бензин', 'Такси и авто'],
    ['Ozon', 'Покупки'], [null, 'Другое'],
  ]) assert.equal(getCategoryMeta(title).label, label, title)
})

test('category totals include neutral rows, rank by amount and leave metadata intact', () => {
  const result = categoryTotals([
    { description: 'Кофе', amount: 200 }, { description: '', amount: 350 },
    { description: 'Метро', amount: 80 }, { title: 'Чай', amount: 160 },
  ])
  assert.deepEqual(result.map(c => [c.key, c.total]), [['coffee', 360], ['neutral', 350], ['transit', 80]])
  assert.equal(getCategoryMeta('Кофе').total, undefined)
  assert.deepEqual(categoryTotals([]), [])
})
