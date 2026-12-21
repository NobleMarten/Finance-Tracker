import { expenses } from '../../e2e/fixtures'
import { toDateInput } from '../../src/utils/date'
import { monthInsights } from '../../src/utils/monthInsights'

// Reuse the screenshot dataset for all screens. No real API or session.
export const transactions = expenses.map(row => ({
  ...row,
  description: row.title === 'Untitled' ? '' : row.title,
  ts: new Date(row.spent_at),
}))
const now = new Date()
const month = now.getMonth() + 1
const year = now.getFullYear()
const figures = monthInsights({ transactions, month, year, dailyAmounts: [], completedDays: 0 })
const totals = new Map()
for (const { ts, amount } of figures.ops) {
  const day = toDateInput(ts)
  totals.set(day, (totals.get(day) ?? 0) + amount)
}
const daily = Array.from(totals, ([date, amount]) => ({ date, amount }))
const analytics = {
  daily,
  year_daily: daily,
  currentmonth: figures.total,
  prevmonth: 9800,
  avgday: Math.round(figures.total / daily.length),
  topexp: [...figures.ops].sort((a, b) => b.amount - a.amount).slice(0, 3),
  insights: { ...figures, avg_check: figures.avgCheck },
  trend: [8350, 12000, 10400, 11500, 9800, figures.total].map((amount, i) => ({
    month: month - 5 + i, year, amount,
  })),
}

export const api = {
  getStats: async () => analytics,
  getAnalytics: async () => analytics,
  getRate: async () => ({ rate: 0.0124 }),
  getDailyTotals: async () => daily,
  getSummary: async (from, to) => ({
    sum: transactions.filter(t => t.ts >= new Date(from) && t.ts < new Date(to))
      .reduce((sum, t) => sum + t.amount, 0),
  }),
}
