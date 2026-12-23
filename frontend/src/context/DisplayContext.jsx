import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useReport } from '../hooks/useReports'
import { formatDisplayText, isValidRate } from '../utils/currency'

const DisplayContext = createContext({
  currency: 'RUB',
  requestedCurrency: 'RUB',
  setCurrency: () => {},
  rate: null,
  rateAvailable: false,
  rateError: null,
  retryRate: () => {},
  hidden: false,
  toggleHidden: () => {},
  formatPlain: rub => formatDisplayText(rub),
})

/**
 * Display-only currency (RUB / USD) and privacy masking ("eye") state.
 * Reuses the shared `useReport(reports, 'getRate', 'RUB', 'USD')` cache so
 * switching currency never triggers extra network requests or modifies expenses.
 */
export function DisplayProvider({ reports, children }) {
  const [requestedCurrency, setRequestedCurrency] = useState('RUB')
  const [hidden, setHidden] = useState(false)
  const rateReport = useReport(reports, 'getRate', 'RUB', 'USD')

  const rawRate = rateReport.data?.rate
  const rateAvailable = !rateReport.error && isValidRate(rawRate)
  const rate = rateAvailable ? rawRate : null
  const currency = requestedCurrency === 'USD' && rateAvailable ? 'USD' : 'RUB'

  const setCurrency = useCallback((next) => {
    if (next === 'USD' && !rateAvailable) {
      setRequestedCurrency('RUB')
      return false
    }
    setRequestedCurrency(next === 'USD' ? 'USD' : 'RUB')
    return true
  }, [rateAvailable])

  const toggleHidden = useCallback(() => {
    setHidden(prev => !prev)
  }, [])

  // Plain-text amount in the active currency (for inline captions and labels).
  const formatPlain = useCallback(
    rub => formatDisplayText(rub, { currency, rate, hidden }),
    [currency, rate, hidden],
  )

  const value = useMemo(() => ({
    currency,
    requestedCurrency,
    setCurrency,
    rate,
    rateAvailable,
    rateError: rateReport.error,
    retryRate: rateReport.retry,
    hidden,
    toggleHidden,
    formatPlain,
  }), [currency, requestedCurrency, setCurrency, rate, rateAvailable, rateReport.error, rateReport.retry, hidden, toggleHidden, formatPlain])

  return <DisplayContext.Provider value={value}>{children}</DisplayContext.Provider>
}

export function useDisplay() {
  return useContext(DisplayContext)
}
