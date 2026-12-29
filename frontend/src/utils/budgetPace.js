import { MAX_AMOUNT } from './expenseAmount.js'

export function validBudget(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_AMOUNT
}

export function computeBudgetPace({ budgetRub, spentRub, now }) {
  if (!validBudget(budgetRub) || !Number.isSafeInteger(spentRub) || spentRub < 0) return null
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const day = now.getDate()
  const elapsedRatio = day / daysInMonth
  const spentRatio = spentRub / budgetRub
  const daysLeft = Math.max(1, daysInMonth - day + 1)
  const remainingRub = Math.max(0, budgetRub - spentRub)
  const overRub = Math.max(0, spentRub - budgetRub)
  return {
    remainingRub, overRub, spentRatio, elapsedRatio, daysLeft,
    dailyAllowanceRub: Math.floor(remainingRub / daysLeft),
    status: overRub > 0 ? 'over' : spentRatio > elapsedRatio ? 'watch' : 'calm',
  }
}
