import { useState } from 'react'
import { useDisplay } from '../context/DisplayContext'
import { MONTHS_GEN } from '../utils/months'

// A chart is one Tab stop, even when the year has hundreds of spending days.
// The SVG data points appear in chronological order in both layouts.
export function useChartDays(days, onOpen) {
  const { formatPlain } = useDisplay()
  const [focused, setFocused] = useState(null)
  const entry = days.includes(focused) ? focused : days[0]

  return (key, month, day, amount) => ({
    role: 'button',
    tabIndex: key === entry ? 0 : -1,
    'aria-label': `${day} ${MONTHS_GEN[month - 1]}, ${formatPlain(amount)}`,
    onFocus: () => setFocused(key),
    onKeyDown: event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        if (!event.repeat) onOpen(month, day)
        return
      }
      const index = days.indexOf(key)
      const next = {
        ArrowLeft: index - 1, ArrowUp: index - 1,
        ArrowRight: index + 1, ArrowDown: index + 1,
        Home: 0, End: days.length - 1,
      }[event.key]
      if (next === undefined) return
      event.preventDefault()
      const points = event.currentTarget.ownerSVGElement.querySelectorAll('[role="button"]')
      points[next]?.focus()
    },
  })
}
