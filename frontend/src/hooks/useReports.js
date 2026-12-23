import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { api } from '../api/api'
import { todayInput } from '../utils/date'

function calendarKey() {
  return todayInput() + ':' + Intl.DateTimeFormat().resolvedOptions().timeZone
}

// Owned by the authenticated App. Switching tabs leaves pending requests alive.
// A new local day or time zone changes the meaning of daily/weekly aggregates.
export function useReports(user, revision) {
  const [calendar, setCalendar] = useState(calendarKey)
  useEffect(() => {
    const check = () => setCalendar(calendarKey())
    const timer = setInterval(check, 30000)
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  // Reset the whole cache when either boundary changes.
  const scope = useMemo(() => ({ user, calendar, store: createStore() }), [user, calendar])
  const { store } = scope
  useEffect(() => {
    store.active = true
    return () => {
      store.active = false
      // StrictMode immediately reattaches the same owner.
      queueMicrotask(() => { if (!store.active) store.clear() })
    }
  }, [store])
  return { ...scope, revision }
}

function readReport(method, result) {
  if (method === 'getRate') return result
  if (method === 'getSummary') {
    if (!Number.isFinite(result?.sum)) throw new Error('Сервер вернул некорректный итог периода')
    return result
  }
  if (method === 'getDailyTotals') {
    if (!Array.isArray(result) || result.some(row => typeof row?.date !== 'string' || !Number.isFinite(row.amount))) {
      throw new Error('Сервер вернул некорректные итоги недели')
    }
    return result
  }
  const daily = result?.daily ?? []
  if (!Number.isFinite(result?.currentmonth) || !Array.isArray(daily) ||
      daily.some(row => typeof row?.date !== 'string' || !Number.isFinite(row.amount))) {
    throw new Error('Сервер вернул некорректный итог периода')
  }
  if (method === 'getAnalytics' && (!result.insights || !Array.isArray(result.year_daily) ||
      !Array.isArray(result.trend) || result.trend.length !== 6)) {
    throw new Error('Сервер вернул неполную статистику')
  }
  return { ...result, daily }
}

function createStore() {
  const entries = new Map()
  const listeners = new Set()
  const publish = (key, entry) => {
    entries.set(key, entry)
    listeners.forEach(listener => listener())
  }
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read: key => entries.get(key),
    clear() {
      entries.forEach(entry => entry.controller?.abort())
      entries.clear()
    },
    load(key, method, first, second, revision, retry = false) {
      const previous = entries.get(key)
      if (previous?.revision === revision && (!retry || previous.pending)) return previous.pending
      previous?.controller?.abort()
      const controller = new AbortController()
      const data = method === 'getRate' && previous?.error ? undefined : previous?.data
      const pending = api[method](first, second, { signal: controller.signal }).then(result => {
        if (controller.signal.aborted) return
        publish(key, { revision, data: readReport(method, result) })
      }).catch(error => {
        if (!controller.signal.aborted) publish(key, { revision, data, error: error.message })
      })
      publish(key, { revision, controller, pending, data })
      return pending
    },
  }
}

export function useReport({ store, revision }, method, first, second) {
  const key = method + ':' + first + ':' + second
  const entry = useSyncExternalStore(store.subscribe, () => store.read(key))
  useEffect(() => {
    if (first != null) store.load(key, method, first, second, revision)
  }, [store, key, method, first, second, revision])
  // The display context exposes retryRate. Keep it stable on unrelated renders.
  const retry = useCallback(
    () => store.load(key, method, first, second, revision, true),
    [store, key, method, first, second, revision],
  )
  return {
    data: entry?.data,
    error: entry?.revision === revision ? entry.error : null,
    retry,
  }
}
