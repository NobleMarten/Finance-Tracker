// The expenses.amount column is a positive PostgreSQL INTEGER in whole roubles.
export const MAX_AMOUNT = 2_147_483_647

export function parseAmount(text) {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value > 0 && value <= MAX_AMOUNT ? value : null
}
