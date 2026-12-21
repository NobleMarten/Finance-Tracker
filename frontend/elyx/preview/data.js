import { analytics, dailyTotals, inPeriod, summary } from '../../e2e/design-data'
export { transactions } from '../../e2e/design-data'

// Static, read-only snapshot of the demo month.
export const api = {
  getStats: async () => analytics,
  getAnalytics: async () => analytics,
  getRate: async () => ({ rate: 0.0124 }),
  getDailyTotals: async (from, to) => dailyTotals(inPeriod(from, to)),
  getSummary: async (from, to) => summary(from, to),
}
