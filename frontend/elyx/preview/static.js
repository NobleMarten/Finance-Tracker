// The canvas has English-only Intl and no animation frames.
export { scaledFontSize, titleOf, NO_TITLE, greeting } from '../../src/utils/format.js'
export const usePrefersReducedMotion = () => true
export const useAuth = () => ({ user: { email: 'boris@example.com' } })
export const NumberTicker = ({ value, format }) => format(value)
export const fmtUsd = (amount, rate) => rate && amount > 0 ? '$' + Math.round(amount * rate) : null
export const currentMonth = () => 'Ноябрь'
export const fmtShort = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
export const fmtRub = n => `${fmtShort(n)}\u00a0₽`
export const fmtRubSigned = n => `−${fmtRub(n)}`
export const fmtTime = date => [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')
