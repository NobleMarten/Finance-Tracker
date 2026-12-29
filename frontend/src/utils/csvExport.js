import { getCategoryMeta } from './categoryIcon.js'
import { toDateInput } from './date.js'

function textCell(value) {
  // Check control characters before trimming, then quote the entire protected cell.
  const text = /^\s*[\t\r\n=+@-]/.test(value) ? "'" + value : value
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

export function buildExpensesCsv(expenses) {
  const lines = ['\uFEFFДата,Время,Сумма (RUB),Категория,Описание']
  for (const row of expenses) {
    const date = new Date(row.spent_at ?? row.ts)
    if (!Number.isFinite(date.getTime()) || !Number.isSafeInteger(row.amount) || row.amount < 1) {
      throw new Error('Некорректная дата или сумма расхода')
    }
    const time = [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')
    const title = row.description ?? (row.title === 'Untitled' ? '' : row.title ?? '')
    lines.push([toDateInput(date), time, row.amount, textCell(getCategoryMeta(title).label), textCell(title)].join(','))
  }
  return lines.join('\r\n') + '\r\n'
}

export async function fetchAllExpensesForExport(getTransactions) {
  const expenses = []
  const ids = new Set()
  const cursors = new Set()
  let cursor = null
  do {
    const page = await getTransactions({ limit: 100, cursor })
    const rows = page && Object.hasOwn(page, 'expense') ? page.expense : page?.items
    if (rows !== null && !Array.isArray(rows)) throw new Error('Некорректный список трат')
    const previousCount = expenses.length
    for (const row of rows ?? []) {
      if (!Number.isInteger(row?.id) || row.id <= 0) throw new Error('Некорректный идентификатор расхода')
      if (ids.has(row.id)) continue
      ids.add(row.id)
      expenses.push(row)
    }
    cursor = page.next_cursor ?? null
    if (cursor === null) break
    if (!Number.isInteger(cursor.id) || cursor.id <= 0 || typeof cursor.spent_at !== 'string' || !cursor.spent_at) {
      throw new Error('Некорректный курсор')
    }
    // Preserve the API's sub-millisecond precision. Overlapping pages must still advance.
    const key = cursor.id + ':' + cursor.spent_at
    if (cursors.has(key) || previousCount === expenses.length) throw new Error('Повторная страница расходов')
    cursors.add(key)
  } while (cursor)
  return expenses
}
