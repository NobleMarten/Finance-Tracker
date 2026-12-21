import { MONTHS_GEN } from '../../src/utils/months'

// Only the generated preview module imports this clock. Elyx's Intl ignores ru-RU.
export function PreviewDate(...args) {
  const date = new Date(...(args.length ? args : [PreviewDate.now()]))
  const format = date.toLocaleDateString.bind(date)
  date.toLocaleDateString = (locale, options) => {
    if (locale === 'ru-RU' && options?.month === 'long' && options.day) {
      return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`
    }
    return format(locale, options)
  }
  return date
}

PreviewDate.now = () => Date.UTC(2026, 10, 16, 12)
