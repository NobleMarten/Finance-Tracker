/**
 * Display-only currency conversion and formatting for RUB / USD.
 * Stored amounts remain whole roubles; switching currency never mutates data.
 */

const rubIntFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const usdPartsFmt = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function isValidRate(rate) {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0
}

/** Converts integer roubles to USD rounded to two decimals at display time. */
export function convertRubToUsd(rub, rate) {
  if (!isValidRate(rate)) return null
  return Math.round(Math.abs(rub || 0) * rate * 100) / 100
}

function splitUsdParts(usd) {
  const parts = usdPartsFmt.formatToParts(usd)
  let whole = ''
  let fraction = ''
  let inFraction = false
  for (const part of parts) {
    if (part.type === 'decimal') {
      inFraction = true
      fraction += part.value
    } else if (inFraction) {
      fraction += part.value
    } else {
      whole += part.value
    }
  }
  return { whole, fraction }
}

/**
 * Formats an integer rouble value into display parts:
 * `{ main, fraction, symbol, srUnit, text, masked }`.
 *
 * - `withSymbol`: false for the hero total where the currency code button sits beside it.
 * - `signed`: true for expense rows (`−290 ₽` / `−3,22 $`).
 * - `hidden`: true when privacy mode is active.
 */
export function formatDisplayAmount(
  rub,
  { currency = 'RUB', rate = null, hidden = false, signed = false, withSymbol = true } = {},
) {
  const useUsd = currency === 'USD' && isValidRate(rate)
  const unit = useUsd ? '$' : '₽'
  const prefix = signed ? '−' : ''

  if (hidden) {
    const mask = withSymbol ? `${prefix}•••` : '••••'
    return {
      main: mask,
      fraction: '',
      symbol: '',
      srUnit: '',
      text: 'Сумма скрыта',
      masked: true,
    }
  }

  if (rub === null || rub === undefined) {
    return {
      main: '—',
      fraction: '',
      symbol: withSymbol ? ` ${unit}` : '',
      srUnit: withSymbol ? '' : ` ${unit}`,
      text: `— ${unit}`,
      masked: false,
    }
  }

  if (useUsd) {
    const usd = convertRubToUsd(rub, rate)
    const { whole, fraction } = splitUsdParts(usd)
    const symbol = withSymbol ? ' $' : ''
    return {
      main: `${prefix}${whole}`,
      fraction,
      symbol,
      srUnit: withSymbol ? '' : ' $',
      text: `${prefix}${whole}${fraction} $`,
      masked: false,
    }
  }

  const whole = rubIntFmt.format(Math.round(Math.abs(rub || 0)))
  const symbol = withSymbol ? ' ₽' : ''
  return {
    main: `${prefix}${whole}`,
    fraction: '',
    symbol,
    srUnit: withSymbol ? '' : ' ₽',
    text: `${prefix}${whole} ₽`,
    masked: false,
  }
}

export function formatDisplayText(rub, opts) {
  return formatDisplayAmount(rub, opts).text
}

/** Adaptive hero font size accounting for narrow viewports (320px) and USD decimals. */
export function scaledHeroSize(rub, { currency = 'RUB', rate = null, hidden = false, desktop = false } = {}) {
  const baseMax = desktop ? 52 : 49
  const baseMin = desktop ? 28 : 26
  if (hidden || rub === null || rub === undefined) return baseMax
  const parts = formatDisplayAmount(rub, { currency, rate, withSymbol: false })
  const visibleLen = (parts.main + parts.fraction).length
  const threshold = desktop ? 9 : 6
  if (visibleLen <= threshold) return baseMax
  return Math.max(baseMin, Math.round(baseMax - (visibleLen - threshold) * 4))
}
