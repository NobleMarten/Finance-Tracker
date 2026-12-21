import { MONTHS_GEN } from '../../src/utils/months.js'

export const demoNow = '2026-11-16T15:00:00+03:00'

// Only the generated preview module substitutes PreviewDate for Date. Elyx's Intl ignores ru-RU.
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

PreviewDate.now = () => new Date(demoNow).getTime()
