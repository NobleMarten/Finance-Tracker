import { useSyncExternalStore } from 'react'
import { validBudget } from '../utils/budgetPace'

const KEY = 'ft_preferences'
export const ACTIONS = {
  add: 'Добавить', yesterday: 'Вчера', repeat: 'Повторить', search: 'Поиск',
  history: 'История', stats: 'Статистика',
}
const defaults = {
  actions: ['add', 'yesterday', 'repeat', 'search'],
  period: 'month', recent: null, monthlyBudget: null, compact: false, animate: true, haptics: true,
}

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    const result = { ...defaults }
    for (const key of ['compact', 'animate', 'haptics']) {
      if (typeof saved?.[key] === 'boolean') result[key] = saved[key]
    }
    if (['month', 'week', 'day'].includes(saved?.period)) result.period = saved.period
    if ([3, 5, 8, 10].includes(saved?.recent)) result.recent = saved.recent
    if (validBudget(saved?.monthlyBudget)) result.monthlyBudget = saved.monthlyBudget
    const list = saved?.actions
    if (Array.isArray(list) && list.length === 4 && new Set(list).size === 4 &&
        list.includes('add') && list.every(id => typeof id === 'string' && Object.hasOwn(ACTIONS, id))) {
      result.actions = list
    }
    return result
  } catch { return defaults }
}

let preferences = read()
const listeners = new Set()
function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getPreference(key) { return preferences[key] }

export function usePreference(key) {
  return useSyncExternalStore(subscribe, () => key ? preferences[key] : preferences)
}

export function setPreference(key, value) {
  preferences = { ...preferences, [key]: value }
  try { localStorage.setItem(KEY, JSON.stringify(preferences)) } catch { /* Session only. */ }
  listeners.forEach(listener => listener())
}

export function chooseAction(index, id) {
  const actions = [...preferences.actions]
  const other = actions.indexOf(id)
  if (other !== -1) actions[other] = actions[index]
  else if (actions[index] === 'add') return
  actions[index] = id
  setPreference('actions', actions)
}
