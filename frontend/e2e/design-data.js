import { monthInsights } from '../src/utils/monthInsights.js'
import { demoNow } from '../elyx/preview/clock.js'
export { demoNow }

export function at(daysAgo, hours, minutes) {
  const day = new Date(new Date(demoNow).getTime() - daysAgo * 86_400_000).toISOString().slice(0, 10)
  const time = [hours, minutes].map(n => String(n).padStart(2, '0')).join(':')
  return day + 'T' + time + ':00+03:00'
}

export const expenses = [
  { title: 'Кофе', amount: 320, spent_at: at(0, 9, 12) },
  { title: 'Такси', amount: 680, spent_at: at(0, 8, 40) },
  { title: 'Untitled', amount: 150, spent_at: at(1, 19, 5) },
  { title: 'Продукты', amount: 2_840, spent_at: at(1, 18, 30) },
  { title: 'Обед', amount: 540, spent_at: at(2, 13, 15) },
  { title: 'Кино', amount: 900, spent_at: at(3, 21, 0) },
  { title: 'Аптека', amount: 1_210, spent_at: at(5, 11, 20) },
  { title: 'Спортзал', amount: 4_500, spent_at: at(9, 7, 30) },
  { title: 'Книги', amount: 1_390, spent_at: at(14, 16, 0) },
  { title: 'Продукты', amount: 3_120, spent_at: at(20, 18, 0) },
  { title: 'Связь', amount: 600, spent_at: at(34, 10, 0) },
  { title: 'Продукты', amount: 2_400, spent_at: at(40, 18, 0) },
].map((e, i) => ({ id: 100 + i, user_id: 1, created_at: e.spent_at, ...e }))

// The canvas uses its own clock. Keep Moscow wall times there and in Node tests.
export const transactions = expenses.map(row => ({
  ...row,
  description: row.title === 'Untitled' ? '' : row.title,
  ts: new Date(row.spent_at.slice(0, 19)),
}))

export function inPeriod(from, to) {
  return expenses.filter(row => {
    const time = new Date(row.spent_at).getTime()
    return (!from || time >= new Date(from).getTime()) && (!to || time < new Date(to).getTime())
  })
}

export function dailyTotals(rows) {
  const days = new Map()
  for (const row of rows) {
    const date = row.spent_at.slice(0, 10)
    const day = days.get(date) ?? { date, amount: 0, count: 0 }
    day.amount += row.amount
    day.count++
    days.set(date, day)
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

const [year, month] = demoNow.split('-').map(Number)
const figures = monthInsights({ transactions, month, year, dailyAmounts: [], completedDays: 0 })
const daily = dailyTotals(figures.ops)
export const analytics = {
  daily,
  year_daily: dailyTotals(expenses),
  currentmonth: figures.total,
  prevmonth: 9800,
  avgday: Math.round(figures.total / daily.length),
  topexp: [...figures.ops].sort((a, b) => b.amount - a.amount).slice(0, 3),
  insights: {
    count: figures.count, median: figures.median, avg_check: figures.avgCheck,
    large: figures.large, frequent: figures.frequent,
  },
  trend: [8350, 12000, 10400, 11500, 9800, figures.total].map((amount, i) => ({
    month: month - 5 + i, year, amount,
  })),
}

export function summary(from, to) {
  const rows = inPeriod(from, to)
  return { sum: rows.reduce((sum, row) => sum + row.amount, 0), count: rows.length }
}
